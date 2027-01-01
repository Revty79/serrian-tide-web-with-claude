// node --import tsx tools/art.mjs <folder>           Check a folder of finished artwork against the library, and change nothing
// node --import tsx tools/art.mjs <folder> --write   Bring its pictures into public/art
//
// The art is part of the program, like the code. A record finds its picture by its permanent ID and its name, so nothing
// is saved in a database: a new site has every picture from the start, and another site's Item with the same number never
// gets the wrong one. The library is only read, to match the numbers in the folder.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { planPictures, slug } from "./lib/art.mjs";
import { loadEnvironment, openReadOnly, root } from "./lib/database.mjs";
import { suggestedCreatureArtwork } from "../src/features/appearances/artwork-suggestions.ts";

// What the list says about a figure for the map, and about a portrait.
const figure = ({ sha256 }, bytes) => ({ sha256, bytes: bytes.length });
const portrait = async bytes => { const { width, height } = await sharp(bytes).metadata(); return { portrait: [width, height] }; };
const items = `select id, canonical_id as key, name, is_system_canon as official, archived_at is not null as archived from items`;
// Pixel art for the map is a PNG, and the realistic figure of the character sheet is a WebP. The part behind the body is a file of its own.
const file = ({ view, depth }) => `${depth === "behind" ? ".back" : ""}.${view === "map" ? "png" : "webp"}`;
const raceFiles = { body: "", "closed-hand": "-hand", "preview-with-hair": "-look" };

const groups = [
  { name: "items", label: "Item pictures", index: "items/index.json", only: () => true,
    records: items, place: record => `items/${record.key}.webp`, note: record => record.name },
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
  // People: a body for a man and a woman of each Race, and the hair and clothes that fit each of the twelve body shapes.
  { name: "races", label: "Race bodies", index: "characters/index.json", only: ({ group, use, view }) => group === "race" && (view === "sheet" || use === "body"),
    records: `select id, name, is_system_canon as official, archived_at is not null as archived from races`,
    place: ({ name }, entry) => `races/${slug(name)}-${entry.sex}${raceFiles[entry.use]}${file(entry)}`, key: ({ name }) => slug(name),
    note: ({ name }, { id, use, view, sex, alignment, defaultLook, ...entry }, bytes, known) => ({ id, name, shape: alignment.slice(0, -2),
      ...(use === "body" && view === "map" ? { [sex]: { ...figure(entry, bytes), ...Object.fromEntries(Object.entries(defaultLook ?? {}).filter(([, value]) => value)) } } : known) }) },
  { name: "wardrobe", label: "Hair and clothes", index: "characters/index.json", only: ({ group }) => group === "wardrobe",
    place: (_, entry) => `wardrobe/${entry.alignment}/${entry.piece}${file(entry)}`, key: (_, { alignment, piece }) => `${alignment}/${piece}`,
    note: (_, entry, bytes, known) => ({ use: entry.use, dye: entry.dye, ...(entry.hides ? { hides: entry.hides } : {}), ...known, [entry.depth === "behind" ? `${entry.view}Back` : entry.view]: entry.view === "map" ? figure(entry, bytes) : true }) },
  // Gear, as somebody wears it on each body shape, or holds it. It is found by its Item and never saved in a look, so no checksum is kept.
  { name: "worn", label: "Worn gear", index: "characters/index.json", only: ({ group }) => group === "worn-item", records: items,
    place: ({ key }, entry) => `worn/${entry.alignment}/${key}${file(entry)}`,
    note: ({ name }, { use, hides, view, depth, alignment }, _, known) => ({ name, use, ...(hides ? { hides } : {}), ...known,
      ...(depth === "behind" ? { [`${view}Back`]: [...new Set([...known?.[`${view}Back`] ?? [], alignment])].sort() } : {}) }) },
  { name: "held", label: "Held weapons", index: "characters/index.json", only: ({ group }) => group === "held-item", records: items,
    place: ({ key }, entry) => `held/${key}${file(entry)}`,
    note: async ({ name }, { view, grip }, bytes, known) => ({ name, ...known, ...(view === "sheet" ? { grip, size: (await portrait(bytes)).portrait } : {}) }) },
];

const folder = process.argv.slice(2).find(value => !value.startsWith("--")), write = process.argv.includes("--write");
if (!folder || !existsSync(folder)) { console.error("Give the artwork folder: node --import tsx tools/art.mjs <folder> [--write]"); process.exit(1); }
const library = await openReadOnly(loadEnvironment()), to = path.join(root, "public", "art");
const open = file => existsSync(file) ? readFileSync(file) : null;
try {
  for (const { name, label, index, only, records, place, note, key = record => record.key } of groups) {
    if (!existsSync(path.join(folder, index))) { console.log(`${label}: not in this folder`); continue; }
    const entries = JSON.parse(readFileSync(path.join(folder, index), "utf8")).entries.filter(only);
    const plan = planPictures(entries, { records: records && (await library.query(records)).rows, place, read: file => open(path.join(folder, path.dirname(index), file)), existing: target => open(path.join(to, target)) });
    console.log(`${label}: ${plan.add.length} pictures are new, ${plan.replace.length} replaced, ${plan.same.length} already here, ${plan.skip.length} skipped`);
    for (const { entry, record } of plan.byName) console.log(`  Matched by name: ${entry.name} (${entry.id} in the folder, ${record.id} here)`);
    for (const { entry, reason } of plan.skip) console.log(`  Skipped: ${entry.name} (${entry.id}), because ${reason}`);
    if (!write) continue;
    const list = path.join(root, "data", "art", `${name}.json`), known = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : {};
    for (const { target, bytes } of [...plan.add, ...plan.replace]) { mkdirSync(path.dirname(path.join(to, target)), { recursive: true }); writeFileSync(path.join(to, target), bytes); }
    for (const { entry, record, bytes } of [...plan.add, ...plan.replace, ...plan.same]) {
      const id = key(record, entry), kept = await note(record, entry, bytes, known[id]);
      known[id] = typeof kept === "string" ? kept : { ...known[id], ...kept };
    }
    mkdirSync(path.dirname(list), { recursive: true });
    // One line for each record, so a change is easy to read.
    writeFileSync(list, `{\n${Object.entries(known).sort(([a], [b]) => a < b ? -1 : 1).map(([key, value]) => ` ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(",\n")}\n}\n`);
  }
  // Where the hands and the hit numbers are on each body shape. It is the same for every Race of that shape.
  const about = path.join(folder, "characters/index.json");
  if (write && existsSync(about)) {
    const shapes = Object.entries(JSON.parse(readFileSync(about, "utf8")).alignments).map(([name, { mapHands, sheetRightHand, sheetHitMarkers }]) => [name, { hands: mapHands, grip: sheetRightHand, hits: Object.values(sheetHitMarkers) }]);
    writeFileSync(path.join(root, "data", "art", "shapes.json"), `{\n${shapes.map(([name, value]) => ` ${JSON.stringify(name)}: ${JSON.stringify(value)}`).join(",\n")}\n}\n`);
  }
  if (!write) console.log("Nothing was changed. Add --write to bring them in.");
} finally { await library.end(); }
