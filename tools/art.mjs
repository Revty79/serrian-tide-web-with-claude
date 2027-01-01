// node tools/art.mjs <folder>           Check a folder of finished artwork against the library, and change nothing
// node tools/art.mjs <folder> --write   Bring its pictures into public/art
//
// The art is part of the program, like the code. A record finds its picture by its permanent ID and its name, so nothing
// is saved in a database: a new site has every picture from the start, and another site's Item with the same number never
// gets the wrong one. The library is only read, to match the numbers in the folder.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { planPictures } from "./lib/art.mjs";
import { loadEnvironment, openReadOnly, root } from "./lib/database.mjs";

const groups = [
  { name: "items", label: "Item pictures", index: "items/index.json", only: () => true,
    records: `select id, canonical_id as key, name, is_system_canon as official, archived_at is not null as archived from items`,
    place: record => `items/${record.key}.webp` },
];

const folder = process.argv.slice(2).find(value => !value.startsWith("--")), write = process.argv.includes("--write");
if (!folder || !existsSync(folder)) { console.error("Give the artwork folder: node tools/art.mjs <folder> [--write]"); process.exit(1); }
const library = await openReadOnly(loadEnvironment()), to = path.join(root, "public", "art");
const open = file => existsSync(file) ? readFileSync(file) : null;
try {
  for (const { name, label, index, only, records, place } of groups) {
    if (!existsSync(path.join(folder, index))) { console.log(`${label}: not in this folder`); continue; }
    const entries = JSON.parse(readFileSync(path.join(folder, index), "utf8")).entries.filter(only);
    const plan = planPictures(entries, { records: (await library.query(records)).rows, place, read: file => open(path.join(folder, path.dirname(index), file)), existing: target => open(path.join(to, target)) });
    console.log(`${label}: ${plan.add.length} new, ${plan.replace.length} replaced, ${plan.same.length} already here, ${plan.skip.length} skipped`);
    for (const { entry, record } of plan.byName) console.log(`  Matched by name: ${entry.name} (${entry.id} in the folder, ${record.id} here)`);
    for (const { entry, reason } of plan.skip) console.log(`  Skipped: ${entry.name} (${entry.id}), because ${reason}`);
    if (!write) continue;
    const list = path.join(root, "data", "art", `${name}.json`), known = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : {};
    for (const { target, bytes } of [...plan.add, ...plan.replace]) { mkdirSync(path.dirname(path.join(to, target)), { recursive: true }); writeFileSync(path.join(to, target), bytes); }
    for (const { record } of [...plan.add, ...plan.replace, ...plan.same]) known[record.key] = record.name;
    mkdirSync(path.dirname(list), { recursive: true });
    writeFileSync(list, JSON.stringify(Object.fromEntries(Object.entries(known).sort(([a], [b]) => a < b ? -1 : 1)), null, 1) + "\n");
  }
  if (!write) console.log("Nothing was changed. Add --write to bring them in.");
} finally { await library.end(); }
