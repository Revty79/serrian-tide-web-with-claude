// Uploaded artwork and Shop files live in folders, not in the database.
// Every stored file is permanent: a name never gets new contents. Copying is
// therefore safe to repeat, and an existing file is never overwritten.
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, createReadStream, existsSync, linkSync, mkdirSync, readdirSync, realpathSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";
import { root } from "./database.mjs";

export const FOLDERS = [
  { name: "atlas-assets", label: "artwork", setting: "SERRIAN_ASSET_ROOT" },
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

/** Where a storage folder keeps this kind of file. The original's server calls its artwork folder "artwork". */
const keptIn = (from, folder) => [folder.name, ...(folder.name === "atlas-assets" ? ["artwork"] : [])].map(name => path.join(from, name)).find(place => existsSync(place));

/** Copy the original site's storage folder. `source` holds atlas-assets, or artwork on its server. */
export async function copyFiles(source, log = () => {}) {
  const from = path.resolve(source), report = [];
  if (!FOLDERS.some(folder => keptIn(from, folder))) throw new Error(`No atlas-assets or artwork folder was found in ${from}.`);
  for (const folder of FOLDERS) {
    const origin = keptIn(from, folder), target = folderPath(folder);
    if (!origin) continue;
    mkdirSync(target, { recursive: true });
    if (realpathSync(origin) === realpathSync(target)) throw new Error("The source and destination folders are the same.");
    log(`Copying ${folder.label} files`);
    const entry = { folder: folder.name, copied: 0, present: 0, bytes: 0, problems: [] };
    for (const file of walk(origin)) {
      const relative = path.relative(origin, file), wanted = path.join(target, relative), hash = await digest(file);
      // Files are named by their own checksum, which catches damage at the source.
      const named = /^([a-f0-9]{64})$/.exec(path.basename(file))?.[1];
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
  const object = (base, hash) => path.join(base, "objects", hash.slice(0, 2), hash);
  const [assets, store] = FOLDERS.map(folderPath);
  const list = async text => (await pool.query({ text, rowMode: "array" })).rows;
  const wanted = {
    artwork: (await list("select distinct o->>'sha256' from atlas_asset_version v, jsonb_array_elements(v.objects) o")).map(([hash]) => object(assets, hash)),
    "Shop files": (await list("select distinct sha256 from product_file")).map(([hash]) => object(store, hash)),
  };
  return Object.entries(wanted).map(([label, files]) => ({ label, needed: files.length, missing: files.filter(file => !existsSync(file)).length }));
}
