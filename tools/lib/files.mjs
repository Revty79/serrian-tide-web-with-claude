// Uploaded artwork, terrain and height data live in folders, not in the database.
// Every stored file is permanent: a name never gets new contents. Copying is
// therefore safe to repeat, and an existing file is never overwritten.
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, createReadStream, existsSync, linkSync, mkdirSync, readdirSync, realpathSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";
import { root } from "./database.mjs";

export const FOLDERS = [
  { name: "atlas-assets", label: "artwork", setting: "SERRIAN_ASSET_ROOT" },
  { name: "world-terrain", label: "terrain", setting: "SERRIAN_TERRAIN_ROOT" },
  { name: "world-raster", label: "height data", setting: "SERRIAN_RASTER_ROOT" },
  { name: "store-files", label: "Shop files", setting: "SERRIAN_STORE_ROOT" },
];
export const folderPath = folder => path.resolve(root, process.env[folder.setting]?.trim() || path.join("storage", folder.name));

export async function digest(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
export function* walk(directory, base = directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) { if (!(directory === base && entry.name === "staging")) yield* walk(full, base); }
    else if (entry.isFile() && !entry.name.endsWith(".partial")) yield full;
  }
}

/** Copy the original site's storage folder. `source` holds atlas-assets, world-terrain and world-raster. */
export async function copyFiles(source, log = () => {}) {
  const from = path.resolve(source), report = [];
  if (!FOLDERS.some(folder => existsSync(path.join(from, folder.name)))) {
    throw new Error(`No atlas-assets, world-terrain or world-raster folder was found in ${from}.`);
  }
  for (const folder of FOLDERS) {
    const origin = path.join(from, folder.name), target = folderPath(folder);
    if (!existsSync(origin)) continue;
    mkdirSync(target, { recursive: true });
    if (realpathSync(origin) === realpathSync(target)) throw new Error("The source and destination folders are the same.");
    log(`Copying ${folder.label} files`);
    const entry = { folder: folder.name, copied: 0, present: 0, bytes: 0, problems: [] };
    for (const file of walk(origin)) {
      const relative = path.relative(origin, file), wanted = path.join(target, relative), hash = await digest(file);
      // Artwork and terrain files are named by their own checksum, which catches damage at the source.
      const named = /^([a-f0-9]{64})(\.i16)?$/.exec(path.basename(file))?.[1];
      if (named && named !== hash) { entry.problems.push(`${relative}: damaged in the original folder`); continue; }
      if (existsSync(wanted)) {
        if (await digest(wanted) === hash) entry.present++;
        else entry.problems.push(`${relative}: a different file is already here and was kept`);
        continue;
      }
      mkdirSync(path.dirname(wanted), { recursive: true });
      const partial = `${wanted}.${randomUUID()}.partial`;
      try {
        copyFileSync(file, partial);
        if (await digest(partial) !== hash) throw new Error(`${relative} did not copy exactly.`);
        linkSync(partial, wanted);
      } finally { if (existsSync(partial)) unlinkSync(partial); }
      entry.copied++; entry.bytes += statSync(wanted).size;
    }
    report.push(entry);
  }
  return report;
}

/** Which stored files the database expects, and how many are missing here. */
export async function checkFiles(pool) {
  const object = (base, hash, extension = "") => path.join(base, "objects", hash.slice(0, 2), hash + extension);
  const [assets, terrain, raster, store] = FOLDERS.map(folderPath);
  const list = async text => (await pool.query({ text, rowMode: "array" })).rows;
  const wanted = {
    artwork: (await list("select distinct o->>'sha256' from atlas_asset_version v, jsonb_array_elements(v.objects) o")).map(([hash]) => object(assets, hash)),
    terrain: (await list("select sha256 from world_terrain_tile union select sha256 from world_terrain_refinement_tile")).map(([hash]) => object(terrain, hash, ".i16")),
    "height data": (await list("select distinct v.bundle, a.key from world_raster_asset a join world_raster_version v on v.id=a.version_id")).map(([bundle, key]) => path.join(raster, bundle, key)),
    ...((await list("select to_regclass('platform.product_file') is not null"))[0][0] ? { "Shop files": (await list("select distinct sha256 from platform.product_file")).map(([hash]) => object(store, hash)) } : {}),
  };
  return Object.entries(wanted).map(([label, files]) => ({ label, needed: files.length, missing: files.filter(file => !existsSync(file)).length }));
}
