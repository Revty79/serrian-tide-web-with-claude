import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { artworkCollection, artworkGrant } from "@/db/artwork-library-schema";
import { user } from "@/db/auth-schema";
import { userRole } from "@/db/authorization-schema";
import { entitlement, libraryGrant, product, productVersion, type Deliverable } from "@/db/store-schema";
import { world } from "@/db/world-schema";
import { worldSourceRelease } from "@/db/world-continuity-schema";
import { worldUsageChange, worldUsageGrant } from "@/db/world-usage-schema";
import { publishLiveSessionRevocationInTransaction } from "@/features/authorization/live-session-revocation";
import { assetRightsId, assertSourceUse, assertWorldSourceUse, rightsSources } from "@/features/worlds/source-rights-store";
import { collectionAccess } from "@/features/worlds/artwork-library-service";
import { WorldError } from "@/features/worlds/world-errors";
import { editorTokenHash } from "@/features/worlds/world-access-service";
import { isCampaignContinuityWorld } from "@/features/worlds/world-continuity-state";
import { Refused, type Transaction } from "../authority/core";
import { recordEvent } from "../authority/history";
import { assertRecordsCanBeSold, giveRecords } from "./creations";
import { CONTENTS_LIMIT } from "./record-kinds";

const NOTE = "Shop: ";

/** The same checks the original sharing screens make, before a World can be sold or delivered. */
export async function assertWorldCanBeSold(tx: Transaction, worldId: string, ownerId?: string) {
  const [source] = await tx.select().from(world).where(eq(world.id, worldId)).for("update");
  if (!source || (ownerId && source.ownerId !== ownerId)) throw new Refused("Choose a World you own.");
  if (source.archivedAt) throw new Refused(`Restore ${source.name} before offering it.`);
  if (await isCampaignContinuityWorld(tx, worldId)) throw new Refused("A Campaign’s own copy of a World can’t be offered in the Shop.");
  const [release] = await tx.select({ id: worldSourceRelease.id }).from(worldSourceRelease).where(and(eq(worldSourceRelease.worldId, worldId), eq(worldSourceRelease.published, true), eq(worldSourceRelease.scope, "ordinary"))).limit(1);
  if (!release) throw new Refused(`Publish a release of ${source.name} first. Customers receive published releases, never your unfinished work.`);
  await assertWorldSourceUse(tx, worldId, ["display", "customer-access", "editable-data"], true);
  return source;
}

async function assertArtworkCanBeSold(tx: Transaction, sellerId: string, collectionId: string, version: number) {
  const [head] = await tx.select().from(artworkCollection).where(eq(artworkCollection.id, collectionId)).for("update");
  if (!head || head.ownerId !== sellerId || head.archived) throw new Refused("Choose an artwork collection you own.");
  const { saved } = await collectionAccess(tx, sellerId, collectionId, version, true);
  if (saved.manifest.version === 2 && saved.manifest.constructions.some(entry => !entry.recipients || !entry.export)) throw new Refused("Review the recipient and export rights of every construction in this collection first.");
  for (const asset of saved.manifest.assets) {
    const id = await assetRightsId(tx, asset.id, asset.version);
    if (!(await rightsSources(tx, [id]))[0]?.libraryLicense) throw new Refused("Record the license of every image in this collection before offering it.");
    await assertSourceUse(tx, id, ["display", "customer-access", "editable-data"]);
  }
  return head;
}

export async function validateContents(tx: Transaction, seller: { id: string }, productId: string, contents: Deliverable[]) {
  if (!contents.length) throw new Refused("Add what customers receive.");
  if (contents.length > CONTENTS_LIMIT) throw new Refused(`A product can include up to ${CONTENTS_LIMIT} things.`);
  if (new Set(contents.map(item => JSON.stringify(item))).size !== contents.length) throw new Refused("Something is included twice.");
  await assertRecordsCanBeSold(tx, seller.id, contents);
  try {
    for (const item of contents) {
      if (item.type === "record") continue;
      if (item.type === "world") await assertWorldCanBeSold(tx, item.worldId, seller.id);
      else if (item.type === "artwork") await assertArtworkCanBeSold(tx, seller.id, item.collectionId, item.version);
      else if (item.type === "file") {
        const { rows } = await tx.execute(sql`select 1 from product_file where id=${item.fileId} and product_id=${productId}`);
        if (!rows.length) throw new Refused("A file in this product is missing. Add it again.");
      } else {
        if (item.productId === productId) throw new Refused("A product can’t include itself.");
        const [part] = await tx.select().from(product).where(eq(product.id, item.productId));
        if (!part || part.sellerId !== seller.id && !part.official || part.status !== "published") throw new Refused("A set can only include your own published products.");
        const [version] = await tx.select().from(productVersion).where(eq(productVersion.id, part.liveVersionId!));
        if (version.contents.some(entry => entry.type === "product")) throw new Refused("A set can’t include another set.");
      }
    }
  } catch (error) {
    // The original World rules explain themselves. Pass that on.
    if (error instanceof WorldError) throw new Refused(error.message);
    throw error;
  }
}

/** Opens the G.O.D. tools that a membership or a purchased World needs. They stay open when it ends, so nobody is locked out of what they made. */
async function giveCreatorAccess(tx: Transaction, userId: string, reason = "Included with a purchase or membership") {
  const added = await tx.insert(userRole).values({ userId, role: "god", included: true }).onConflictDoNothing().returning();
  if (!added.length) return;
  await recordEvent(tx, { actorId: null, targetId: userId, action: "account.access-given", subject: "G.O.D.", reason });
  await publishLiveSessionRevocationInTransaction(tx, userId);
}
export { giveCreatorAccess };

async function changeWorldGrant(tx: Transaction, worldId: string, recipientId: string, state: "active" | "revoked", note: string) {
  const [source] = await tx.select().from(world).where(eq(world.id, worldId)).for("update");
  if (!source || source.ownerId === recipientId) return;
  const [old] = await tx.select().from(worldUsageGrant).where(and(eq(worldUsageGrant.worldId, worldId), eq(worldUsageGrant.recipientId, recipientId))).for("update");
  if ((old?.state ?? "revoked") === state) return;
  if (state === "revoked") {
    // Permission the World's owner gave personally is theirs to take back, not the Shop's.
    const [latest] = await tx.select().from(worldUsageChange).where(eq(worldUsageChange.grantId, old!.id)).orderBy(desc(worldUsageChange.createdAt)).limit(1);
    if (!latest?.note.startsWith(NOTE)) return;
  }
  const now = new Date(), values = { state, updatedAt: now, revision: (old?.revision ?? 0) + 1 };
  const [next] = old ? await tx.update(worldUsageGrant).set(values).where(eq(worldUsageGrant.id, old.id)).returning()
    : await tx.insert(worldUsageGrant).values({ ...values, id: randomUUID(), worldId, issuerId: source.ownerId, recipientId, source: "manual-owner", releaseIds: [], protectedContent: false }).returning();
  const requestId = randomUUID();
  await tx.insert(worldUsageChange).values({ id: randomUUID(), worldId, grantId: next.id, actorId: source.ownerId, requestId, inputHash: editorTokenHash(requestId + state), note: NOTE + note, before: old ?? null, after: next, createdAt: now });
}

async function changeArtworkGrant(tx: Transaction, collectionId: string, version: number, recipientId: string, access: "use" | "revoked") {
  const [head] = await tx.select().from(artworkCollection).where(eq(artworkCollection.id, collectionId)).for("update");
  if (!head || head.ownerId === recipientId) return;
  const where = and(eq(artworkGrant.collectionId, collectionId), eq(artworkGrant.version, version), eq(artworkGrant.recipientId, recipientId));
  const [old] = await tx.select().from(artworkGrant).where(where).for("update");
  if (access === "use" ? old && ["use", "use-and-export"].includes(old.access) : !old || old.access !== "use") return;
  if (old) await tx.update(artworkGrant).set({ access, revision: old.revision + 1, issuerId: head.ownerId }).where(where);
  else await tx.insert(artworkGrant).values({ collectionId, version, recipientId, issuerId: head.ownerId, revision: 1, access });
}

async function deliverItem(tx: Transaction, userId: string, item: Deliverable, note: string) {
  if (item.type === "world") {
    const source = await assertWorldCanBeSold(tx, item.worldId);
    await changeWorldGrant(tx, item.worldId, userId, "active", note);
    if (source.ownerId !== userId) await giveCreatorAccess(tx, userId);
  } else if (item.type === "artwork") await changeArtworkGrant(tx, item.collectionId, item.version, userId, "use");
  // Files are delivered by owning them: the download checks the entitlement every time.
}

/** The versions someone owns: the one they bought and every approved one since. */
export async function ownedVersions(tx: Transaction, row: { productId: string; versionId: string }) {
  const [first] = await tx.select({ number: productVersion.number }).from(productVersion).where(eq(productVersion.id, row.versionId));
  return tx.select().from(productVersion).where(and(eq(productVersion.productId, row.productId), eq(productVersion.status, "approved"), sql`${productVersion.number} >= ${first.number}`)).orderBy(productVersion.number);
}

/**
 * Give someone what their purchase includes. Safe to repeat. A problem with one item is
 * recorded and can be retried; it never undoes a payment that already succeeded.
 */
export async function deliver(tx: Transaction, entitlementId: string, note: string): Promise<string[]> {
  const [row] = await tx.select().from(entitlement).where(eq(entitlement.id, entitlementId)).for("update");
  if (!row || row.revokedAt) return [];
  const problems: string[] = [], versions = await ownedVersions(tx, row);
  if (await giveRecords(tx, row, versions.flatMap(version => version.contents))) await giveCreatorAccess(tx, row.userId);
  for (const version of versions) for (const item of version.contents) {
    if (item.type === "record") continue;
    if (item.type === "product") {
      const [part] = await tx.select().from(product).where(eq(product.id, item.productId));
      if (!part?.liveVersionId) { problems.push("A product in this set is unavailable."); continue; }
      const [child] = await tx.insert(entitlement).values({ userId: row.userId, productId: part.id, versionId: part.liveVersionId, source: "bundle", parentId: row.id }).onConflictDoNothing().returning();
      const [existing] = child ? [child] : await tx.select().from(entitlement).where(and(eq(entitlement.parentId, row.id), eq(entitlement.productId, part.id)));
      problems.push(...await deliver(tx, existing.id, note));
      continue;
    }
    try { await tx.transaction(step => deliverItem(step, row.userId, item, note)); }
    catch (error) {
      if (!(error instanceof WorldError) && !(error instanceof Refused)) throw error;
      problems.push(error.message);
    }
  }
  if (problems.length) await recordEvent(tx, { actorId: null, targetId: row.userId, action: "store.delivery-problem", subject: note, reason: problems.join(" ").slice(0, 500) });
  return problems;
}

/** Stop new use. Campaign work already made from a purchase always stays with the customer. */
export async function withdraw(tx: Transaction, entitlementId: string, reason: string) {
  const [row] = await tx.select().from(entitlement).where(eq(entitlement.id, entitlementId)).for("update");
  if (!row || row.revokedAt) return;
  await tx.update(entitlement).set({ revokedAt: new Date(), revokedReason: reason }).where(eq(entitlement.id, row.id));
  await tx.delete(libraryGrant).where(eq(libraryGrant.entitlementId, row.id));
  for (const child of await tx.select({ id: entitlement.id }).from(entitlement).where(eq(entitlement.parentId, row.id))) await withdraw(tx, child.id, reason);
  // Keep anything they also own through another purchase.
  const others = await tx.select().from(entitlement).where(and(eq(entitlement.userId, row.userId), isNull(entitlement.revokedAt), ne(entitlement.id, row.id)));
  const kept = new Set((await Promise.all(others.map(other => ownedVersions(tx, other)))).flat().flatMap(version => version.contents.map(item => JSON.stringify(item))));
  for (const version of await ownedVersions(tx, row)) for (const item of version.contents) {
    if (kept.has(JSON.stringify(item))) continue;
    if (item.type === "world") await changeWorldGrant(tx, item.worldId, row.userId, "revoked", reason);
    if (item.type === "artwork") await changeArtworkGrant(tx, item.collectionId, item.version, row.userId, "revoked");
  }
}

/** Existing owners receive an approved update without buying again. */
export async function deliverUpdate(tx: Transaction, productId: string, note: string) {
  const owners = await tx.select({ id: entitlement.id }).from(entitlement).where(and(eq(entitlement.productId, productId), isNull(entitlement.revokedAt)));
  for (const owner of owners) await deliver(tx, owner.id, note);
  return owners.length;
}

export async function ownsProduct(tx: Transaction, userId: string, productIds: string[]) {
  if (!productIds.length) return new Set<string>();
  const rows = await tx.select({ id: entitlement.productId }).from(entitlement).where(and(eq(entitlement.userId, userId), isNull(entitlement.revokedAt), inArray(entitlement.productId, productIds)));
  return new Set(rows.map(row => row.id));
}
export const accountName = async (tx: Transaction, id: string) => (await tx.select({ name: user.name }).from(user).where(eq(user.id, id)))[0]?.name ?? "";
