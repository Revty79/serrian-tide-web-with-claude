import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { link, mkdir, open, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { artworkCollection, artworkCollectionVersion } from "@/db/artwork-library-schema";
import { user } from "@/db/auth-schema";
import { entitlement, ledgerEntry, libraryGrant, orderLine, product, productCategory, productFile, productVersion, promotion, refund, storeOrder, type Deliverable, type Listing } from "@/db/store-schema";
import { world } from "@/db/world-schema";
import { authorityOf, confirmPermission, Refused, type Member, type Transaction } from "../authority/core";
import { recordEvent } from "../authority/history";
import { readSettings } from "../authority/settings";
import { membershipOf, requireRoom } from "../membership/service";
import { comesAlong, namedRecords, ownRecords } from "./creations";
import { deliverUpdate, ownedVersions, validateContents } from "./fulfillment";
import { CONTENTS_LIMIT, LIBRARIES, type ChoiceGroup } from "./record-kinds";

export type Product = typeof product.$inferSelect;
export type Version = typeof productVersion.$inferSelect;
const RESERVED = new Set(["cart", "orders", "library", "sell", "pay", "categories", "new"]);
export const SCENES = ["shop", "worlds", "heavens", "realms", "convergence", "commons", "office-artwork", "office-equipment", "office-inventory", "office-creatures", "office-races", "office-skills", "office-derived-abilities", "office-campaigns", "office-overview"] as const;

/* ---------- Browsing ---------- */

export const listCategories = (all = false) => db.select().from(productCategory).where(all ? undefined : eq(productCategory.active, true)).orderBy(asc(productCategory.position), asc(productCategory.name));

export async function browse({ category, search = "", sort = "newest", seller, page = 1, size = 24 }: { category?: string; search?: string; sort?: string; seller?: string; page?: number; size?: number }) {
  const pattern = "%" + search.trim().replace(/[\\%_]/g, "\\$&") + "%";
  const where = and(eq(product.status, "published"), category ? eq(product.categoryId, category) : undefined, seller ? eq(product.sellerId, seller) : undefined,
    search.trim() ? or(ilike(product.title, pattern), ilike(product.summary, pattern), ilike(product.description, pattern)) : undefined);
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(product).where(where);
  const pages = Math.max(1, Math.ceil(total / size)), current = Math.min(Math.max(1, page), pages);
  const order = sort === "price-low" ? [asc(product.priceCents)] : sort === "price-high" ? [desc(product.priceCents)] : sort === "name" ? [asc(sql`lower(${product.title})`)] : [desc(product.createdAt)];
  const rows = await db.select({ product, category: productCategory.name, seller: user.name }).from(product).innerJoin(productCategory, eq(productCategory.id, product.categoryId)).innerJoin(user, eq(user.id, product.sellerId)).where(where).orderBy(...order, asc(product.id)).limit(size).offset((current - 1) * size);
  return { rows, total, pages, page: current };
}

export async function readProduct(filter: { slug?: string; id?: string }) {
  const [row] = await db.select({ product, category: productCategory.name, seller: user.name }).from(product).innerJoin(productCategory, eq(productCategory.id, product.categoryId)).innerJoin(user, eq(user.id, product.sellerId))
    .where(filter.id ? eq(product.id, filter.id) : eq(product.slug, filter.slug ?? ""));
  if (!row) return null;
  const versions = await db.select().from(productVersion).where(eq(productVersion.productId, row.product.id)).orderBy(desc(productVersion.number));
  return { ...row, versions, live: versions.find(version => version.id === row.product.liveVersionId) ?? null, open: versions.find(version => version.status !== "approved") ?? null };
}

/** Names of what a product includes, for people deciding whether to buy it. */
export async function describeContents(contents: Deliverable[]) {
  const pick = <T extends Deliverable["type"]>(type: T) => contents.filter((item): item is Extract<Deliverable, { type: T }> => item.type === type);
  const [records, worlds, files, products, art] = await Promise.all([
    namedRecords(db, contents),
    pick("world").length ? db.select({ id: world.id, name: world.name }).from(world).where(inArray(world.id, pick("world").map(item => item.worldId))) : [],
    pick("file").length ? db.select().from(productFile).where(inArray(productFile.id, pick("file").map(item => item.fileId))) : [],
    pick("product").length ? db.select({ id: product.id, title: product.title, slug: product.slug }).from(product).where(inArray(product.id, pick("product").map(item => item.productId))) : [],
    pick("artwork").length ? db.select({ id: artworkCollectionVersion.collectionId, version: artworkCollectionVersion.version, manifest: artworkCollectionVersion.manifest }).from(artworkCollectionVersion).where(inArray(artworkCollectionVersion.collectionId, pick("artwork").map(item => item.collectionId))) : [],
  ]);
  return contents.map(item => {
    if (item.type === "record") {
      const found = records.find(row => row.kind === item.kind && row.id === item.recordId), library = found?.library ?? (item.kind === "item" ? "equipment" : item.kind);
      return { item, library, kind: LIBRARIES[library].one, name: found?.name ?? "No longer available", detail: found?.note ?? "", official: found?.official };
    }
    if (item.type === "world") return { item, kind: "World", name: worlds.find(row => row.id === item.worldId)?.name ?? "World", detail: "Use it in your own Campaigns" };
    if (item.type === "file") { const file = files.find(row => row.id === item.fileId); return { item, kind: "File", name: file?.name ?? "File", detail: "Download", bytes: file?.bytes }; }
    if (item.type === "product") { const part = products.find(row => row.id === item.productId); return { item, kind: "Product", name: part?.title ?? "Product", detail: "Included in this set", slug: part?.slug }; }
    const found = art.find(row => row.id === item.collectionId && row.version === item.version);
    return { item, kind: "Artwork", name: found?.manifest.collection.name ?? "Artwork", detail: found ? `${found.manifest.assets.length} images for your maps` : "Images for your maps" };
  });
}

/* ---------- Making products ---------- */

export async function canPublish(member: Member) { return member.permissions.has("store.products") || (await membershipOf(member.id)).publishing; }

async function slugFor(tx: Transaction, title: string) {
  const base = title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "product";
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!RESERVED.has(slug) && !(await tx.select({ id: product.id }).from(product).where(eq(product.slug, slug))).length) return slug;
  }
}
/** Lock a product its seller, or staff for official ones, is allowed to change. */
async function ownProduct(tx: Transaction, actorId: string, productId: string) {
  const [item] = await tx.select().from(product).where(eq(product.id, productId)).for("update");
  if (!item) throw new Refused("That product no longer exists.");
  if (item.official ? !(await authorityOf(tx, actorId)).permissions.has("store.products") : item.sellerId !== actorId) throw new Refused("You can’t change this product.");
  return item;
}

export async function createProduct(actorId: string, input: { title: string; categoryId: string; official: boolean }) {
  return db.transaction(async tx => {
    const authority = await authorityOf(tx, actorId);
    if (input.official ? !authority.permissions.has("store.products") : !(await membershipOf(actorId, tx)).publishing) throw new Refused(input.official ? "Your account can’t create official products." : "Publishing needs the Creator membership.");
    const title = input.title.trim().slice(0, 120);
    if (!title) throw new Refused("Give your product a title.");
    const [category] = await tx.select().from(productCategory).where(and(eq(productCategory.id, input.categoryId), eq(productCategory.active, true)));
    if (!category) throw new Refused("Choose a category.");
    const [made] = await tx.insert(product).values({ slug: await slugFor(tx, title), sellerId: actorId, official: input.official, categoryId: category.id, title }).returning();
    await tx.insert(productVersion).values({ productId: made.id, number: 1, contents: [], listing: listingOf(made), createdBy: actorId });
    return made.id;
  });
}
const listingOf = (item: Product): Listing => ({ title: item.title, summary: item.summary, description: item.description, categoryId: item.categoryId, scene: item.scene, coverFileId: item.coverFileId });

/** The version being worked on. A published product gets a new one, so the live listing stays as reviewed. */
async function openVersion(tx: Transaction, item: Product, actorId: string) {
  const [current] = await tx.select().from(productVersion).where(and(eq(productVersion.productId, item.id), sql`${productVersion.status} <> 'approved'`)).for("update");
  if (current?.status === "in-review") throw new Refused("This version is being reviewed. Withdraw it to make changes.");
  if (current) return current;
  const [latest] = await tx.select().from(productVersion).where(eq(productVersion.productId, item.id)).orderBy(desc(productVersion.number)).limit(1);
  return (await tx.insert(productVersion).values({ productId: item.id, number: latest.number + 1, contents: latest.contents, listing: listingOf(item), createdBy: actorId }).returning())[0];
}

export async function saveListing(actorId: string, productId: string, input: Omit<Listing, "coverFileId">) {
  await db.transaction(async tx => {
    const item = await ownProduct(tx, actorId, productId), version = await openVersion(tx, item, actorId);
    if (!input.title.trim()) throw new Refused("Give your product a title.");
    if (!(await tx.select({ id: productCategory.id }).from(productCategory).where(eq(productCategory.id, input.categoryId))).length) throw new Refused("Choose a category.");
    if (!SCENES.includes(input.scene as never)) throw new Refused("Choose one of the scenes.");
    const listing: Listing = { ...input, title: input.title.trim(), coverFileId: version.listing.coverFileId };
    await tx.update(productVersion).set({ listing }).where(eq(productVersion.id, version.id));
    // Until it is first published, the product shows its draft title in the seller's own lists.
    if (!item.liveVersionId) await tx.update(product).set({ ...listing, updatedAt: new Date() }).where(eq(product.id, productId));
  });
}
export async function savePrice(actorId: string, productId: string, priceCents: number | null) {
  await db.transaction(async tx => {
    const item = await ownProduct(tx, actorId, productId);
    if (priceCents === null && item.status === "published") throw new Refused("A published product needs a price. Enter 0 to make it free.");
    if (item.status === "published" && !item.official && priceCents && (await readSettings(tx))["store.commissionBps"] === null) throw new Refused("Paid products can’t be sold until the Website Owner sets the Shop’s commission.");
    await tx.update(product).set({ priceCents, updatedAt: new Date() }).where(eq(product.id, productId));
    if (item.official) await recordEvent(tx, { actorId, action: "store.price-changed", subject: item.title, previous: { cents: item.priceCents }, resulting: { cents: priceCents } });
  });
}
/** `add` and `remove` take several things at once. Returns how many were added. */
export async function changeContents(actorId: string, productId: string, change: { add?: Deliverable[]; remove?: Deliverable[]; notes?: string }) {
  const { added, hashes } = await db.transaction(async tx => {
    const item = await ownProduct(tx, actorId, productId), version = await openVersion(tx, item, actorId);
    const here = new Set(version.contents.map(entry => JSON.stringify(entry))), gone = new Set(change.remove?.map(entry => JSON.stringify(entry)));
    const added = (change.add ?? []).filter(entry => !here.has(JSON.stringify(entry)));
    const contents = [...version.contents, ...added].filter(entry => !gone.has(JSON.stringify(entry)));
    if (added.length) await validateContents(tx, { id: item.sellerId }, productId, contents);
    await tx.update(productVersion).set({ contents, notes: change.notes ?? version.notes }).where(eq(productVersion.id, version.id));
    return { added: added.length, hashes: gone.size ? await dropUnusedFiles(tx, productId) : [] };
  });
  await removeUnusedObjects(hashes);
  return added;
}

/** People keep what they have for good, so only a product nobody ever ordered or received can be deleted. */
export async function deleteProduct(actorId: string, productId: string) {
  const hashes = await db.transaction(async tx => {
    const item = await ownProduct(tx, actorId, productId);
    if ((await tx.execute(sql`select 1 from order_line where product_id=${productId} union all select 1 from entitlement where product_id=${productId} limit 1`)).rows.length)
      throw new Refused("Someone already ordered or received this product, so it can’t be deleted. Take it off sale instead: new customers won’t see it, and everyone who has it keeps it.");
    const { rows: [set] } = await tx.execute<{ title: string }>(sql`select p.title from product_version v join product p on p.id=v.product_id where v.contents @> ${JSON.stringify([{ type: "product", productId }])}::jsonb and (v.id=p.live_version_id or v.status<>'approved') limit 1`);
    if (set) throw new Refused(`“${set.title}” includes this product. Remove it there first.`);
    await tx.update(product).set({ status: "draft", liveVersionId: null, coverFileId: null }).where(eq(product.id, productId));
    await tx.delete(productVersion).where(eq(productVersion.productId, productId));
    await tx.delete(promotion).where(eq(promotion.productId, productId));
    const files = await tx.delete(productFile).where(eq(productFile.productId, productId)).returning({ hash: productFile.sha256 });
    await tx.delete(product).where(eq(product.id, productId));
    if (item.official || item.liveVersionId) await recordEvent(tx, { actorId, targetId: item.official ? null : item.sellerId, action: "store.deleted", subject: item.title });
    return files.map(file => file.hash);
  });
  await removeUnusedObjects(hashes);
}

export async function submitProduct(actorId: string, productId: string) {
  return db.transaction(async tx => {
    const item = await ownProduct(tx, actorId, productId);
    if (["retired", "suspended"].includes(item.status)) throw new Refused(item.status === "retired" ? "Put this product back on sale first." : "This product was suspended. Contact the Shop’s staff.");
    const version = await openVersion(tx, item, actorId);
    if (item.priceCents === null) throw new Refused("Set a price first. Enter 0 to make it free.");
    if (!version.listing.summary.trim()) throw new Refused("Add a short summary for the Shop.");
    await validateContents(tx, { id: item.sellerId }, productId, version.contents);
    if (item.official) {
      await tx.update(productVersion).set({ status: "in-review", submittedAt: new Date() }).where(eq(productVersion.id, version.id));
      await approve(tx, actorId, item, { ...version, status: "in-review" });
      return "Published. It is now in the Shop.";
    }
    if (!(await membershipOf(actorId, tx)).publishing) throw new Refused("Publishing needs the Creator membership.");
    await tx.update(productVersion).set({ status: "in-review", submittedAt: new Date(), reviewNote: "" }).where(eq(productVersion.id, version.id));
    if (!item.liveVersionId) await tx.update(product).set({ status: "in-review", updatedAt: new Date() }).where(eq(product.id, productId));
    return "Sent for review. You’ll see the decision here.";
  });
}
export async function withdrawSubmission(actorId: string, productId: string) {
  await db.transaction(async tx => {
    const item = await ownProduct(tx, actorId, productId);
    const changed = await tx.update(productVersion).set({ status: "draft", submittedAt: null }).where(and(eq(productVersion.productId, productId), eq(productVersion.status, "in-review"))).returning();
    if (!changed.length) throw new Refused("This version was already decided.");
    if (!item.liveVersionId) await tx.update(product).set({ status: "draft" }).where(eq(product.id, productId));
  });
}
export async function setOnSale(actorId: string, productId: string, onSale: boolean) {
  await db.transaction(async tx => {
    const item = await ownProduct(tx, actorId, productId);
    if (!item.liveVersionId || !["published", "retired"].includes(item.status)) throw new Refused("Only a published product can be taken off sale.");
    await tx.update(product).set({ status: onSale ? "published" : "retired", updatedAt: new Date() }).where(eq(product.id, productId));
  });
}

/* ---------- Review ---------- */

async function approve(tx: Transaction, actorId: string, item: Product, version: Version) {
  if (item.priceCents === null) throw new Refused("This product has no price.");
  if (!item.official && item.priceCents > 0 && (await readSettings(tx))["store.commissionBps"] === null) throw new Refused("Set the Shop’s commission before approving paid creator products. The Website Owner does this in Shop rules.");
  await validateContents(tx, { id: item.sellerId }, item.id, version.contents);
  await tx.update(productVersion).set({ status: "approved", decidedBy: actorId, decidedAt: new Date() }).where(eq(productVersion.id, version.id));
  await tx.update(product).set({ ...version.listing, status: "published", liveVersionId: version.id, reviewNote: "", updatedAt: new Date(), revision: item.revision + 1 }).where(eq(product.id, item.id));
  const owners = await deliverUpdate(tx, item.id, `${version.listing.title}, version ${version.number}`);
  await recordEvent(tx, { actorId, targetId: item.official ? null : item.sellerId, action: "store.published", subject: version.listing.title, resulting: { version: version.number, owners } });
}

export async function decideProduct(actorId: string, versionId: string, approved: boolean, note: string) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.review");
    const [found] = await tx.select({ id: productVersion.productId }).from(productVersion).where(eq(productVersion.id, versionId));
    const [item] = await tx.select().from(product).where(eq(product.id, found?.id ?? randomUUID())).for("update");
    const [version] = await tx.select().from(productVersion).where(eq(productVersion.id, versionId)).for("update");
    if (!item || version?.status !== "in-review") throw new Refused("This version was already decided or withdrawn.");
    if (item.sellerId === actorId && !item.official) throw new Refused("Someone else needs to review your own product.");
    if (approved) return approve(tx, actorId, item, version);
    if (note.length < 3) throw new Refused("Tell the creator what to change.");
    await tx.update(productVersion).set({ status: "returned", reviewNote: note, decidedBy: actorId, decidedAt: new Date() }).where(eq(productVersion.id, versionId));
    if (!item.liveVersionId) await tx.update(product).set({ status: "changes-requested", reviewNote: note }).where(eq(product.id, item.id));
    await recordEvent(tx, { actorId, targetId: item.sellerId, action: "store.returned", subject: version.listing.title, reason: note });
  });
}
export async function suspendProduct(actorId: string, productId: string, suspended: boolean, reason: string) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.review");
    const [item] = await tx.select().from(product).where(eq(product.id, productId)).for("update");
    if (!item?.liveVersionId || (suspended ? item.status === "suspended" : item.status !== "suspended")) throw new Refused("This product’s status already changed.");
    await tx.update(product).set({ status: suspended ? "suspended" : "published", reviewNote: suspended ? reason : "" }).where(eq(product.id, productId));
    await recordEvent(tx, { actorId, targetId: item.sellerId, action: suspended ? "store.suspended" : "store.restored", subject: item.title, reason });
  });
}
export const reviewQueue = () => db.select({ version: productVersion, product, seller: user.name }).from(productVersion).innerJoin(product, eq(product.id, productVersion.productId)).innerJoin(user, eq(user.id, product.sellerId)).where(eq(productVersion.status, "in-review")).orderBy(asc(productVersion.submittedAt));

/* ---------- Files ---------- */

const OFFICE = "application/vnd.openxmlformats-officedocument.";
/** The Office formats here can't hold macros. The older .doc and .xls can, so they stay out. */
const FILE_TYPES: Record<string, string> = { pdf: "application/pdf", docx: OFFICE + "wordprocessingml.document", xlsx: OFFICE + "spreadsheetml.sheet", pptx: OFFICE + "presentationml.presentation", epub: "application/epub+zip", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", zip: "application/zip", txt: "text/plain", md: "text/markdown", csv: "text/csv", json: "application/json", mp3: "audio/mpeg", ogg: "audio/ogg" };
export const FILE_LIMIT = 200_000_000;
export const ACCEPTED_FILES = Object.keys(FILE_TYPES).map(name => "." + name).join(",");
const storeRoot = () => path.resolve(/* turbopackIgnore: true */ process.env.SERRIAN_STORE_ROOT?.trim() || "storage/store-files");
export const storedFile = (hash: string) => { if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("Invalid file."); return path.join(/* turbopackIgnore: true */ storeRoot(), "objects", hash.slice(0, 2), hash); };

/** Uploading and deleting the same file at the same moment wait for each other. */
const holdFile = (tx: Transaction, hash: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"store-file:" + hash}, 0))`);
/** Files that no version of a product mentions anymore. They would only take up the creator's storage. */
async function dropUnusedFiles(tx: Transaction, productId: string) {
  const { rows } = await tx.execute<{ hash: string }>(sql`delete from product_file f where f.product_id=${productId} and f.id is distinct from (select cover_file_id from product where id=${productId})
    and not exists (select 1 from product_version v where v.product_id=${productId} and (v.listing->>'coverFileId'=f.id::text or v.contents @> jsonb_build_array(jsonb_build_object('type','file','fileId',f.id)))) returning f.sha256 as hash`);
  return rows.map(row => row.hash);
}
async function removeUnusedObjects(hashes: string[]) {
  for (const hash of new Set(hashes)) await db.transaction(async tx => {
    await holdFile(tx, hash);
    if (!(await tx.select({ id: productFile.id }).from(productFile).where(eq(productFile.sha256, hash)).limit(1)).length) await unlink(storedFile(hash)).catch(error => { if (error.code !== "ENOENT") throw error; });
  });
}
async function publishBytes(temporary: string, hash: string) {
  const target = storedFile(hash);
  await mkdir(path.dirname(target), { recursive: true });
  if (!existsSync(target)) await link(temporary, target).catch(error => { if (error.code !== "EEXIST") throw error; });
}

/** Streams to disk while hashing. The product only refers to it once it is complete. */
export async function receiveFile(actorId: string, productId: string, rawName: string, purpose: "content" | "cover", body: ReadableStream<Uint8Array>) {
  const name = rawName.replace(/[\\/\u0000-\u001f]/g, "").trim().slice(-120), extension = name.split(".").pop()?.toLowerCase() ?? "";
  if (!FILE_TYPES[extension] || (purpose === "cover" && !["png", "jpg", "jpeg", "webp"].includes(extension))) throw new Refused(purpose === "cover" ? "Choose a PNG, JPEG or WebP image." : "This kind of file can’t be sold here. Use PDF, Word, Excel, PowerPoint, an e-book, images, audio, text or ZIP.");
  await db.transaction(async tx => { await ownProduct(tx, actorId, productId); });
  const staging = path.join(/* turbopackIgnore: true */ storeRoot(), "staging"), temporary = path.join(/* turbopackIgnore: true */ staging, randomUUID());
  await mkdir(staging, { recursive: true });
  const file = await open(temporary, "wx"), limit = purpose === "cover" ? 15_000_000 : FILE_LIMIT;
  let source = temporary;
  try {
    let hash = createHash("sha256"), size = 0;
    for (const reader = body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) { await reader.cancel(); throw new Refused(`Files can be up to ${Math.round(limit / 1_000_000)} MB.`); }
      hash.update(value); await file.write(value);
    }
    await file.close();
    if (!size) throw new Refused("This file is empty.");
    let mediaType = FILE_TYPES[extension]!;
    if (purpose === "cover") {
      // Redraw the picture so nothing hidden in the original file is ever served.
      source = temporary + ".webp"; mediaType = "image/webp";
      const picture = await sharp(temporary, { limitInputPixels: 40_000_000 }).rotate().resize(1200, 675, { fit: "cover", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer().catch(() => { throw new Refused("This image couldn’t be read."); });
      await writeFile(/* turbopackIgnore: true */ source, picture, { flag: "wx" });
      hash = createHash("sha256").update(picture); size = picture.length;
    }
    const digest = hash.digest("hex");
    const { id, hashes } = await db.transaction(async tx => {
      const item = await ownProduct(tx, actorId, productId), version = await openVersion(tx, item, actorId);
      if (!item.official) await requireRoom(tx, item.sellerId, "storage", size);
      if (purpose === "content" && version.contents.length >= CONTENTS_LIMIT) throw new Refused(`A product can include up to ${CONTENTS_LIMIT} things.`);
      await holdFile(tx, digest);
      await publishBytes(source, digest);
      const [saved] = await tx.insert(productFile).values({ ownerId: item.sellerId, productId, name, mediaType, bytes: size, sha256: digest }).returning();
      if (purpose === "cover") {
        await tx.update(productVersion).set({ listing: { ...version.listing, coverFileId: saved.id } }).where(eq(productVersion.id, version.id));
        if (!item.liveVersionId) await tx.update(product).set({ coverFileId: saved.id }).where(eq(product.id, productId));
      } else await tx.update(productVersion).set({ contents: [...version.contents, { type: "file", fileId: saved.id }] }).where(eq(productVersion.id, version.id));
      // A new cover replaces the one before it.
      return { id: saved.id, hashes: purpose === "cover" ? await dropUnusedFiles(tx, productId) : [] };
    });
    await removeUnusedObjects(hashes);
    return id;
  } finally { await file.close().catch(() => {}); for (const made of new Set([temporary, source])) await unlink(made).catch(() => {}); }
}

/** Covers of published products are public. Everything else needs ownership, the seller, or a reviewer. */
export async function fileFor(member: Member | null, fileId: string) {
  const [found] = await db.select({ file: productFile, product }).from(productFile).innerJoin(product, eq(product.id, productFile.productId)).where(eq(productFile.id, fileId));
  if (!found) return null;
  if (found.product.coverFileId === fileId && ["published", "retired"].includes(found.product.status)) return { ...found.file, cover: true };
  if (!member) return null;
  if (found.product.official ? member.permissions.has("store.products") : found.product.sellerId === member.id) return { ...found.file, cover: false };
  if (member.permissions.has("store.review")) return { ...found.file, cover: false };
  const owned = await db.select().from(entitlement).where(and(eq(entitlement.userId, member.id), eq(entitlement.productId, found.product.id), isNull(entitlement.revokedAt)));
  for (const row of owned) for (const version of await ownedVersions(db as unknown as Transaction, row)) {
    if (version.contents.some(item => item.type === "file" && item.fileId === fileId) || version.listing.coverFileId === fileId) return { ...found.file, cover: false };
  }
  return null;
}

/* ---------- Library, seller and staff views ---------- */

export async function readLibrary(userId: string) {
  const rows = await db.select({ entitlement, product, seller: user.name }).from(entitlement).innerJoin(product, eq(product.id, entitlement.productId)).innerJoin(user, eq(user.id, product.sellerId)).where(and(eq(entitlement.userId, userId), isNull(entitlement.revokedAt))).orderBy(desc(entitlement.grantedAt));
  return Promise.all(rows.map(async row => {
    const versions = await ownedVersions(db as unknown as Transaction, row.entitlement);
    const contents = [...new Map(versions.toReversed().flatMap(version => version.contents.map(item => [JSON.stringify(item), item]))).values()];
    const { rows: ready } = await db.execute<{ id: string }>(sql`select world_id as id from world_usage_grant where recipient_id=${userId} and state='active' union select id from world where owner_id=${userId} union select collection_id||':'||version from artwork_grant where recipient_id=${userId} and access in ('use','use-and-export') union select c.id||':'||v.version from artwork_collection c join artwork_collection_version v on v.collection_id=c.id where c.owner_id=${userId}`);
    const available = new Set(ready.map(entry => entry.id)), given = await db.select().from(libraryGrant).where(eq(libraryGrant.entitlementId, row.entitlement.id));
    for (const grant of given) available.add(`race:${grant.raceId}`).add(`creature:${grant.creatureId}`).add(`skill:${grant.skillId}`).add(`derivedAbility:${grant.derivedAbilityId}`).add(`item:${grant.itemId}`);
    return { ...row, latest: versions.at(-1)?.number ?? 1, contents: (await describeContents(contents)).map(entry => ({ ...entry, ready: entry.item.type === "record" ? row.product.sellerId === userId || entry.official || available.has(`${entry.item.kind}:${entry.item.recordId}`) : entry.item.type === "world" ? available.has(entry.item.worldId) : entry.item.type === "artwork" ? available.has(`${entry.item.collectionId}:${entry.item.version}`) : true })) };
  }));
}

export async function sellerProducts(member: Member, official: boolean) {
  return db.select({ product, category: productCategory.name, sales: sql<number>`(select count(*)::int from ${orderLine} l join ${storeOrder} o on o.id = l.order_id where l.product_id = ${product.id} and o.status in ('paid','partially-refunded','refunded'))`, reviewing: sql<boolean>`exists (select 1 from ${productVersion} v where v.product_id = ${product.id} and v.status = 'in-review')`,
    ordered: sql<boolean>`exists (select 1 from ${orderLine} l where l.product_id = ${product.id}) or exists (select 1 from ${entitlement} e where e.product_id = ${product.id})` })
    .from(product).innerJoin(productCategory, eq(productCategory.id, product.categoryId)).where(official ? eq(product.official, true) : and(eq(product.official, false), eq(product.sellerId, member.id))).orderBy(desc(product.updatedAt));
}
/** Records that come along because something in the product needs them. Shown before anyone buys. */
export const alsoIncluded = (sellerId: string, contents: Deliverable[]) => comesAlong(db, sellerId, contents);
/** Once someone ordered or received a product it stays, so they can rely on it. */
export const wasOrdered = async (productId: string) => (await db.execute(sql`select 1 from order_line where product_id=${productId} union all select 1 from entitlement where product_id=${productId} limit 1`)).rows.length > 0;
/** How the editor's lists name something, read back by the page's action. */
export const choiceValue = (item: Deliverable) => item.type === "record" ? `${item.kind}|${item.recordId}` : item.type === "world" ? `world|${item.worldId}` : item.type === "artwork" ? `artwork|${item.collectionId}|${item.version}` : item.type === "file" ? `file|${item.fileId}` : `product|${item.productId}`;

/** Everything this seller could put in a product, except what is already in it. */
export async function offerable(sellerId: string, productId: string, contents: Deliverable[]): Promise<ChoiceGroup[]> {
  const [creations, worlds, collections, products] = await Promise.all([
    ownRecords(db, sellerId),
    db.select({ id: world.id, name: world.name, ready: sql<boolean>`exists (select 1 from world_source_release r where r.world_id = world.id and r.published and r.scope = 'ordinary')` }).from(world).where(and(eq(world.ownerId, sellerId), isNull(world.archivedAt), sql`not exists (select 1 from world_campaign_continuity c where c.world_id = ${world.id})`)).orderBy(asc(world.name)),
    db.select({ id: artworkCollection.id, version: artworkCollection.headVersion, name: sql<string>`${artworkCollectionVersion.manifest}->'collection'->>'name'` }).from(artworkCollection).innerJoin(artworkCollectionVersion, and(eq(artworkCollectionVersion.collectionId, artworkCollection.id), eq(artworkCollectionVersion.version, artworkCollection.headVersion))).where(and(eq(artworkCollection.ownerId, sellerId), eq(artworkCollection.archived, false))),
    db.select({ id: product.id, title: product.title }).from(product).where(and(eq(product.sellerId, sellerId), eq(product.status, "published"))).orderBy(asc(product.title)),
  ]);
  const here = new Set(contents.map(choiceValue));
  const groups: ChoiceGroup[] = [
    ...creations.map(({ library, records, official }) => ({
      id: library, label: LIBRARIES[library].many, choices: records.map(record => ({ value: `${record.kind}|${record.id}`, name: record.name, note: record.note ?? "" })),
      empty: official ? `Your ${official.toLocaleString("en-US")} ${official === 1 ? "one here is" : "here are"} official Serrian Tide content, so everyone already has ${official === 1 ? "it" : "them"} for free.` : "You haven’t made any yet.",
    })),
    { id: "world", label: "Worlds", choices: worlds.map(entry => ({ value: `world|${entry.id}`, name: entry.name, note: "", blocked: entry.ready ? undefined : "Publish a release in Worlds first" })), empty: "You haven’t made a World yet." },
    { id: "artwork", label: "Artwork", choices: collections.map(entry => ({ value: `artwork|${entry.id}|${entry.version}`, name: entry.name, note: `Version ${entry.version}` })), empty: "You haven’t added an artwork collection yet." },
    { id: "product", label: "Products", choices: products.filter(entry => entry.id !== productId).map(entry => ({ value: `product|${entry.id}`, name: entry.title, note: "Sold as part of this set" })), empty: "Published products appear here, so you can sell several as a set." },
  ];
  return groups.map(group => { const left = group.choices.filter(choice => !here.has(choice.value)); return { ...group, choices: left, empty: group.choices.length ? "Everything you have here is already in this product." : group.empty }; });
}
export async function earnings(sellerId: string) {
  const [entries, [{ balance }]] = await Promise.all([
    db.select({ entry: ledgerEntry, title: orderLine.title }).from(ledgerEntry).leftJoin(orderLine, eq(orderLine.id, ledgerEntry.lineId)).where(eq(ledgerEntry.sellerId, sellerId)).orderBy(desc(ledgerEntry.id)).limit(100),
    db.select({ balance: sql<number>`coalesce(sum(${ledgerEntry.amountCents}), 0)::int` }).from(ledgerEntry).where(eq(ledgerEntry.sellerId, sellerId)),
  ]);
  return { entries, balance };
}
export async function creatorBalances() {
  return db.select({ id: user.id, name: user.name, username: user.username, sales: sql<number>`coalesce(sum(${ledgerEntry.amountCents}) filter (where ${ledgerEntry.kind} = 'sale'), 0)::int`, commission: sql<number>`coalesce(-sum(${ledgerEntry.amountCents}) filter (where ${ledgerEntry.kind} in ('commission','commission-return')), 0)::int`, paid: sql<number>`coalesce(-sum(${ledgerEntry.amountCents}) filter (where ${ledgerEntry.kind} = 'payout'), 0)::int`, balance: sql<number>`sum(${ledgerEntry.amountCents})::int`, currency: sql<string>`min(${ledgerEntry.currency})` })
    .from(ledgerEntry).innerJoin(user, eq(user.id, ledgerEntry.sellerId)).groupBy(user.id).orderBy(asc(user.name));
}
/** Records money already sent to a creator outside this site. It doesn't move any. */
export async function recordPayout(actorId: string, sellerId: string, cents: number, note: string) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.rules");
    await tx.select({ id: user.id }).from(user).where(eq(user.id, sellerId)).for("update");
    const [{ balance }] = await tx.select({ balance: sql<number>`coalesce(sum(${ledgerEntry.amountCents}), 0)::int` }).from(ledgerEntry).where(eq(ledgerEntry.sellerId, sellerId));
    if (!Number.isInteger(cents) || cents < 1 || cents > balance) throw new Refused("Enter an amount up to the creator’s balance.");
    await tx.insert(ledgerEntry).values({ sellerId, kind: "payout", amountCents: -cents, currency: (await readSettings(tx))["store.currency"], note, createdBy: actorId });
    await recordEvent(tx, { actorId, targetId: sellerId, action: "store.payout-recorded", subject: note, resulting: { cents } });
  });
}

export async function savePromotion(actorId: string, id: string | null, input: { name: string; code: string | null; percent: number; productId: string | null; startsAt: Date; endsAt: Date | null; maximumUses: number | null; active: boolean }) {
  if (!input.name) throw new Refused("Name this promotion.");
  if (!Number.isInteger(input.percent) || input.percent < 1 || input.percent > 100) throw new Refused("Enter a discount from 1 to 100 percent.");
  if (input.code && !/^[A-Z0-9-]{3,30}$/.test(input.code)) throw new Refused("Codes use 3 to 30 letters, numbers or dashes.");
  if (input.endsAt && input.endsAt <= input.startsAt) throw new Refused("The end must be after the start.");
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.promotions");
    if (input.code) { const [taken] = await tx.select({ id: promotion.id }).from(promotion).where(sql`upper(${promotion.code}) = ${input.code}`); if (taken && taken.id !== id) throw new Refused("Another promotion uses this code."); }
    const [previous] = id ? await tx.select().from(promotion).where(eq(promotion.id, id)).for("update") : [];
    const [saved] = id ? await tx.update(promotion).set(input).where(eq(promotion.id, id)).returning() : await tx.insert(promotion).values({ ...input, createdBy: actorId }).returning();
    await recordEvent(tx, { actorId, action: "store.promotion-saved", subject: input.name, previous, resulting: saved });
  });
}
export const listPromotions = () => db.select({ promotion, product: product.title, uses: sql<number>`(select count(*)::int from ${storeOrder} o where o.promotion_id = ${promotion.id} and o.status in ('paid','partially-refunded','refunded'))` }).from(promotion).leftJoin(product, eq(product.id, promotion.productId)).orderBy(desc(promotion.createdAt));
export const openRefunds = () => db.select({ refund, line: orderLine, order: storeOrder, customer: user.name }).from(refund).innerJoin(orderLine, eq(orderLine.id, refund.lineId)).innerJoin(storeOrder, eq(storeOrder.id, refund.orderId)).innerJoin(user, eq(user.id, storeOrder.userId)).where(eq(refund.status, "requested")).orderBy(asc(refund.createdAt));
export async function saveCategory(actorId: string, id: string | null, name: string, active: boolean) {
  if (!name) throw new Refused("Name this category.");
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.products");
    if (id) await tx.update(productCategory).set({ name, active }).where(eq(productCategory.id, id));
    else {
      const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
      const made = await tx.insert(productCategory).values({ id: key, name, position: 1000 }).onConflictDoNothing().returning();
      if (!key || !made.length) throw new Refused("A category like this already exists.");
    }
    await recordEvent(tx, { actorId, action: "store.category-saved", subject: name });
  });
}
/** Products that have been published at least once, whatever their status is now. */
export async function browseForStaff(search = "") {
  const pattern = "%" + search.trim().replace(/[\\%_]/g, "\\$&") + "%";
  return db.select({ product, seller: user.name }).from(product).innerJoin(user, eq(user.id, product.sellerId))
    .where(and(sql`${product.liveVersionId} is not null`, search.trim() ? or(ilike(product.title, pattern), ilike(user.name, pattern), ilike(user.username, pattern)) : undefined)).orderBy(desc(product.updatedAt)).limit(50);
}
