// node --import tsx tools/art.mjs <folder>           Check a folder of finished artwork against the library, and change nothing
// node --import tsx tools/art.mjs <folder> --write   Bring its pictures into public/art
//
// The art is part of the program, like the code. A record finds its picture by its permanent ID and its name, so nothing
// is saved in a database: a new site has every picture from the start, and another site's Item with the same number never
// gets the wrong one. The library is only read, to match the numbers in the folder.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { planPictures } from "./lib/art.mjs";
import { loadEnvironment, openReadOnly, root } from "./lib/database.mjs";
import { suggestedCreatureArtwork } from "../src/features/appearances/artwork-suggestions.ts";

// What the list says about a figure for the map, and about a portrait.
const figure = ({ sha256 }, bytes) => ({ sha256, bytes: bytes.length });
const portrait = async bytes => { const { width, height } = await sharp(bytes).metadata(); return { portrait: [width, height] }; };

const groups = [
  { name: "items", label: "Item pictures", index: "items/index.json", only: () => true,
    records: `select id, canonical_id as key, name, is_system_canon as official, archived_at is not null as archived from items`,
    place: record => `items/${record.key}.webp`, note: record => record.name },
  // A figure for the map, and a portrait. The list keeps what the site has to know about the figure.
  { name: "creatures", label: "Creatures", index: "characters/index.json", only: entry => entry.group === "creature",
    records: `select id, canonical_id as key, canonical_name as name, is_system_canon as official, archived_at is not null as archived,
      concat_ws(' ', canonical_name, creature_type, family, (select string_agg(movement_mode, ' ') from creature_movement m where m.creature_id = c.id)) as described from creatures c`,
    place: (record, { view }) => `creatures/${record.key}.${view === "map" ? "png" : "webp"}`,
    note: async (record, entry, bytes) => { const { family, locomotion } = suggestedCreatureArtwork(record.described);
      return entry.view === "map" ? { name: record.name, family, locomotion: locomotion === "none" ? "walk" : locomotion, ...figure(entry, bytes) } : portrait(bytes); } },
  { name: "race-forms", label: "Race forms", index: "characters/index.json", only: entry => entry.group === "raceForm",
    records: `select f.id, f.key, f.name, r.is_system_canon as official, r.archived_at is not null as archived from race_forms f join races r on r.id = f.race_id`,
    place: (record, { view }) => `forms/${record.key}.${view === "map" ? "png" : "webp"}`,
    note: (record, entry, bytes) => entry.view === "map" ? { name: record.name, ...figure(entry, bytes) } : portrait(bytes) },
];

const folder = process.argv.slice(2).find(value => !value.startsWith("--")), write = process.argv.includes("--write");
if (!folder || !existsSync(folder)) { console.error("Give the artwork folder: node --import tsx tools/art.mjs <folder> [--write]"); process.exit(1); }
const library = await openReadOnly(loadEnvironment()), to = path.join(root, "public", "art");
const open = file => existsSync(file) ? readFileSync(file) : null;
try {
  for (const { name, label, index, only, records, place, note } of groups) {
    if (!existsSync(path.join(folder, index))) { console.log(`${label}: not in this folder`); continue; }
    const entries = JSON.parse(readFileSync(path.join(folder, index), "utf8")).entries.filter(only);
    const plan = planPictures(entries, { records: (await library.query(records)).rows, place, read: file => open(path.join(folder, path.dirname(index), file)), existing: target => open(path.join(to, target)) });
    console.log(`${label}: ${plan.add.length} pictures are new, ${plan.replace.length} replaced, ${plan.same.length} already here, ${plan.skip.length} skipped`);
    for (const { entry, record } of plan.byName) console.log(`  Matched by name: ${entry.name} (${entry.id} in the folder, ${record.id} here)`);
    for (const { entry, reason } of plan.skip) console.log(`  Skipped: ${entry.name} (${entry.id}), because ${reason}`);
    if (!write) continue;
    const list = path.join(root, "data", "art", `${name}.json`), known = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : {};
    for (const { target, bytes } of [...plan.add, ...plan.replace]) { mkdirSync(path.dirname(path.join(to, target)), { recursive: true }); writeFileSync(path.join(to, target), bytes); }
    for (const { entry, record, bytes } of [...plan.add, ...plan.replace, ...plan.same]) {
      const kept = await note(record, entry, bytes);
      known[record.key] = typeof kept === "string" ? kept : { ...known[record.key], ...kept };
    }
    mkdirSync(path.dirname(list), { recursive: true });
    // One line for each record, so a change is easy to read.
    writeFileSync(list, `{\n${Object.entries(known).sort(([a], [b]) => a < b ? -1 : 1).map(([key, value]) => ` ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(",\n")}\n}\n`);
  }
  if (!write) console.log("Nothing was changed. Add --write to bring them in.");
} finally { await library.end(); }
