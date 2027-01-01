// Artwork storage follows the member's plan. Real pictures go through the real upload, into a disposable folder and database.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { root } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("artwork");
process.env.SERRIAN_ASSET_ROOT = path.join(root, ".local/test-storage/artwork-test");
const { pool } = await import("@/db");
const library = await import("@/features/worlds/artwork-library-service"), membership = await import("@/platform/membership/service");
const { withWorldRequestAuthority } = await import("@/features/worlds/world-authorization-context");

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
async function person(id: string, ...roles: string[]) {
  await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  await rows("insert into session (id, expires_at, token, updated_at, user_id) values ($1, now() + interval '1 day', $1, now(), $2)", ["session-" + id, id]);
  for (const role of roles) await rows("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
/** Runs the way a request from that person's browser does. */
const as = <T,>(userId: string, run: () => Promise<T>) => withWorldRequestAuthority({ userId, sessionId: "session-" + userId, proof: null, review: false, operationId: randomUUID(), reads: new Map() }, run);
const license = { creator: "Test painter", copyright: "Made for this test", name: "Own work", url: "https://example.test/license", source: "Drawn here", cost: "no-cost", credits: "Test painter", terms: "Free to use", display: true, modify: true, recipients: true, export: true };
let shade = 0;
async function picture(name: string) {
  const data = await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 90, g: 40, b: shade += 7 } } }).png().toBuffer(), file = `images/${name.replaceAll(" ", "-")}.png`;
  const manifest = { format: "serrian-artwork-package", version: 1, collection: { id: randomUUID(), version: 1, name, description: "", genres: [], tags: [] }, dependencies: [], assets: [{
    id: randomUUID(), version: 1, kind: "object-sheet", name, genres: [], tags: [], file: { path: file, sha256: createHash("sha256").update(data).digest("hex"), bytes: data.length }, width: 64, height: 64,
    slicing: { width: 64, height: 64, margin: 0, spacing: 0, columns: 1, rows: 1, framePixels: 64 }, frames: [{ index: 0, name, category: "furniture", subcategory: "", tags: [], footprint: [1, 1], anchor: [0.5, 1] }], families: ["local"], animations: [], autotiles: [], license }] };
  return { manifest, files: new Map([[file, data]]) };
}
async function upload(userId: string, name: string, official = false) {
  const { manifest, files } = await picture(name), preview = await as(userId, () => library.previewArtworkImport(userId, randomUUID(), manifest, files, official, true));
  return await as(userId, () => library.changeArtwork(userId, { action: "commit", requestId: randomUUID(), previewId: preview.id, manifest: preview.stage!.manifest })) as { id: string };
}
/** Files somebody uploaded earlier, without writing gigabytes to disk. */
const earlier = (owner: string, images: number, bytes: number) => rows(`with made as (insert into atlas_asset (id, owner_id, revision, head_version) select gen_random_uuid()::text, $1, 1, 1 from generate_series(1,$2::int) returning id)
  insert into atlas_asset_version (asset_id, version, metadata, filename, format, width, height, bytes, objects) select id, 1, '{}', 'old.png', 'png', 1, 1, 1, jsonb_build_array(jsonb_build_object('sha256', md5(id)||md5(id), 'bytes', $3::bigint, 'type', 'original')) from made`, [owner, images, bytes]);
const used = async (id: string) => (await membership.usageOf(id)).storage;

before(async () => { await person("painter", "god", "player"); await person("admin", "admin", "god", "player"); await person("owner", "admin", "god", "player"); await rows("insert into website_owner (singleton, user_id) values (true,'owner')"); });
after(async () => { await pool.end(); rmSync(process.env.SERRIAN_ASSET_ROOT!, { recursive: true, force: true }); });

test("a member can fill the storage their plan promises, not the original 256 MB and 512 images", async () => {
  await upload("painter", "Oak Table"); const first = await used("painter"); assert.ok(first > 0 && first < 100_000);
  await earlier("painter", 600, 1_000_000); assert.equal(await used("painter"), first + 600_000_000);
  await upload("painter", "Oak Chair");
});

test("a full plan refuses new pictures, says why, and still lets the member tidy up", async () => {
  const kept = await upload("painter", "Oak Bench"); await earlier("painter", 1, 9_400_000_000);
  const full = await used("painter"); await assert.rejects(upload("painter", "One Too Many"), /G\.O\.D\. membership has no room for this\. Add more storage/); assert.equal(await used("painter"), full);
  assert.equal((await rows("select 1 from artwork_operation where actor_id='painter' and result is null")).length, 0, "a refused upload leaves nothing half done");
  await as("painter", () => library.changeArtwork("painter", { action: "archive", requestId: randomUUID(), collectionId: kept.id, revision: 1, archived: true }));
  await membership.grantAllowance("owner", "painter", "storage", 5_000_000_000, "Bought five more", null); await upload("painter", "Now It Fits");
});

test("an Item shows its own picture, or else the one that comes with the site", async () => {
  const { itemIllustrations } = await import("@/features/appearances/appearance-service");
  const [{ id: starter }] = await rows<{ id: number }>("select id from items where name='Backpack' and created_by_user_id is null");
  const [{ id: mine }] = await rows<{ id: number }>("insert into items (canonical_id, name, catalog_scope, record_type, family, category, price_basis, created_by_user_id) select 'ITEM-T1', name, catalog_scope, record_type, family, category, price_basis, 'painter' from items where id=$1 returning id", [starter]);
  const pictures = await as("painter", () => itemIllustrations("painter", [starter, mine]));
  // One that somebody made has the same name and gets nothing by itself.
  assert.deepEqual(pictures.map(({ id, src }) => [id, src]), [[starter, "/art/items/ITEM-0001.webp"]]);
});

test("official artwork belongs to the site, and the Website Owner has no limit", async () => {
  await upload("admin", "Official Lantern", true); assert.equal(await used("admin"), 0); await upload("admin", "My Own Lantern"); assert.ok(await used("admin") > 0);
  await earlier("owner", 3, 90_000_000_000); await upload("owner", "Still Fits");
});
