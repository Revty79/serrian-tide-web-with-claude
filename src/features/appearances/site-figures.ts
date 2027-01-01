import "server-only";

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { packageSprite } from "@/features/map-rendering/artwork-package";
import { WorldError } from "@/features/worlds/world-errors";
import creatures from "../../../data/art/creatures.json";
import held from "../../../data/art/held.json";
import raceForms from "../../../data/art/race-forms.json";
import races from "../../../data/art/races.json";
import shapes from "../../../data/art/shapes.json";
import wardrobe from "../../../data/art/wardrobe.json";
import worn from "../../../data/art/worn.json";
import { reviewedRaceFormFamilies } from "./appearance-target";
import type { ResolvedSpriteArtwork, SiteArt } from "./sprite-appearance";
import { spriteDirections, standardSpriteClips, standardSpriteColumns, type SpriteArtwork, type SpriteComponent } from "./sprite-artwork";
import type { SpriteDye, SpriteDyeGroup } from "./sprite-dyes";

// Everything that comes with the site and can stand on the map: people, their clothes and gear, Creatures and Race forms. The
// pictures are in public/art, and data/art says what there is. All of them have one sheet: a row for each facing and six poses
// in it. So a short list of names is enough, and the rest is the same for every piece.
type Checked = { sha256: string; bytes: number };
type Figure = Checked & { name: string; portrait: number[] };
type RaceArt = { name: string; shape: string } & Record<"m" | "f", Checked & { hair?: string; hairColor?: string; beard?: string }>;
type Piece = { use: string; dye: "hair" | "cloth"; hides?: string[]; map?: Checked; mapBack?: Checked; sheet?: boolean; sheetBack?: boolean };
type WornArt = { name: string; use: string; hides?: string[]; mapBack?: string[]; sheetBack?: string[] };
type HeldArt = { name: string; grip: number[]; size: number[] };
export type SiteAsset = ReturnType<typeof packageSprite.parse>;

const pixels = 128;
const license = { creator: "Revty79", copyright: "Revty79", name: "Made with Claude for Revty79", url: "https://github.com/Revty79/serrian-tide-web-with-claude/blob/main/public/art/LICENSE.txt",
  source: "Made with Claude for Revty79.", cost: "no-cost", credits: "Revty79", terms: "Made with Claude for Revty79. Please don't reuse without permission.", display: true, modify: false, recipients: true, export: false };
export const siteSheet = {
  version: 1, kind: "object-sheet", genres: ["fantasy"], families: ["mobile", "tactical"], animations: [], autotiles: [], license, width: pixels * standardSpriteColumns, height: pixels * spriteDirections.length,
  slicing: { width: pixels, height: pixels, margin: 0, spacing: 0, columns: standardSpriteColumns, rows: spriteDirections.length, framePixels: pixels },
  frames: spriteDirections.flatMap((direction, row) => Array.from({ length: standardSpriteColumns }, (_, pose) => ({
    index: row * standardSpriteColumns + pose, name: `${direction} pose ${pose + 1}`, category: "Sprites", subcategory: "Directional movement", tags: [], footprint: [1, 1], anchor: [0.5, 0.875] as [number, number] }))),
};
const walking = { movementStandard: "cardinal-v1", visualWidth: 1, visualHeight: 1.4, clips: standardSpriteClips("cardinal-v1") } as const;

/** The same ID on every site and after every update, because a saved look remembers it. */
export function permanentId(name: string) {
  const hex = createHash("sha256").update(`serrian-tide/art/${name}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Every picture that may be read from public/art here, with its checksum if a saved look can point to it. */
const pictures = new Map<string, Checked | null>();
const art = new Map<string, SiteArt>(), dyeGroups = new Map<string, SpriteDyeGroup>();
function picture(file: string, checked: Checked | null = null) {
  pictures.set(`/art/${file}`, checked);
  return `/art/${file}`;
}
const sheetOf = (file: string, piece: { sheet?: boolean; sheetBack?: boolean }) => ({ ...(piece.sheet ? { front: picture(`${file}.webp`) } : {}), ...(piece.sheetBack ? { back: picture(`${file}.back.webp`) } : {}) });

function asset(file: string, { name, tag, checked, site, sprite }: { name: string; tag: string; checked: Checked; site?: Omit<SiteArt, "map">; sprite: Record<string, unknown> }): SiteAsset {
  const id = permanentId(file), render = { path: `images/${id}-v1-render.png`, ...checked };
  art.set(id, { map: picture(`${file}.png`, checked), ...site });
  return packageSprite.parse({ ...siteSheet, id, name, tags: [tag], file: { ...render, path: `images/${id}.png` }, render, sprite: { ...walking, ...sprite } });
}

const checksum = ({ sha256, bytes }: Checked): Checked => ({ sha256, bytes });
function figure(folder: "creatures" | "forms", key: string, entry: Figure, family: string, locomotion: SpriteArtwork["locomotion"], tag: string) {
  const [width, height] = entry.portrait;
  return asset(`${folder}/${key}`, { name: entry.name, tag, checked: checksum(entry), site: { sheet: { front: picture(`${folder}/${key}.webp`), size: [width, height] } }, sprite: { kind: "complete", bodyFamily: family, alignment: family, locomotion } });
}

const creatureFigures = new Map(Object.entries(creatures as Record<string, Figure & { family: string; locomotion: SpriteArtwork["locomotion"] }>)
  .map(([key, entry]) => [key, figure("creatures", key, entry, entry.family, entry.locomotion, "Creature")]));
const formFigures = new Map(reviewedRaceFormFamilies(Object.keys(raceForms)).map(({ formKey, bodyFamily }) => [formKey,
  figure("forms", formKey, (raceForms as Record<string, Figure>)[formKey], bodyFamily, bodyFamily === "quadruped" ? "quadruped" : "walk", "Race form")]));

const sexes = { m: "Man", f: "Woman" } as const;
export type Sex = keyof typeof sexes;
/** One body for a man and one for a woman of each Race, in plain underwear. */
const bodies = new Map(Object.entries(races as unknown as Record<string, RaceArt>).flatMap(([key, race]) => (["m", "f"] as const).map(sex => [`${key}-${sex}`,
  asset(`races/${key}-${sex}`, { name: `${race.name}, ${sexes[sex].toLowerCase()}`, tag: "Race body", checked: checksum(race[sex]),
    site: { sheet: { front: picture(`races/${key}-${sex}.webp`), hand: picture(`races/${key}-${sex}-hand.webp`) }, face: picture(`races/${key}-${sex}-look.webp`) },
    sprite: { kind: "body", bodyFamily: race.shape, alignment: `${race.shape}-${sex}`, locomotion: "walk", wardrobe: true } })] as const)));

/** What each plain piece is called, and the color it has before anyone chooses one. */
const pieceNames: Readonly<Record<string, readonly [name: string, color?: SpriteDye]>> = {
  short: ["Short hair"], bob: ["Bob"], long: ["Long hair"], tail: ["Tied back"], mohawk: ["Mohawk"], "beard-short": ["Short beard"], "beard-long": ["Long beard"],
  "linen-shirt": ["Linen shirt", "linen"], tunic: ["Tunic", "forest"], robe: ["Robe", "navy"], trousers: ["Trousers", "brown"], boots: ["Boots", "brown"], sandals: ["Sandals", "brown"], gloves: ["Gloves", "brown"],
  belt: ["Belt", "brown"], sash: ["Sash", "crimson"], cloak: ["Cloak", "charcoal"], "hooded-cape": ["Hooded cape", "forest"], jacket: ["Jacket", "rust"], hat: ["Hat", "brown"], scarf: ["Scarf", "crimson"],
};
const component = (use: string) => (use === "beard" ? "facial-hair" : use) as SpriteComponent;

/** Hair, beards and plain clothes, drawn for each body shape. Pieces without a picture for the map aren't offered. */
const pieces = new Map(Object.entries(wardrobe as Record<string, Piece>).flatMap(([key, { use, dye, hides, map, mapBack, ...onSheet }]) => {
  if (!map) return [];
  const [alignment, piece] = key.split("/"), [name, color] = pieceNames[piece], file = `wardrobe/${key}`;
  const shared = { kind: "layer", component: component(use), dyeGroup: dye, bodyFamily: alignment.slice(0, -2), alignment, locomotion: "walk", ...(color ? { usualDye: color } : {}) };
  const back = mapBack && asset(`${file}.back`, { name: `${name}, back`, tag: "Wardrobe", checked: mapBack, sprite: { ...shared, picture: "back" } });
  const whole = asset(file, { name, tag: "Wardrobe", checked: map, site: { sheet: { ...sheetOf(file, onSheet), ...(use === "gloves" ? { coversHand: true } : {}) } },
    sprite: { ...shared, ...(hides ? { hides: hides.map(component) } : {}), ...(back ? { pictures: { back: { id: back.id, version: back.version } } } : {}) } });
  for (const piece of [whole, ...(back ? [back] : [])]) for (const src of [art.get(piece.id)!.map, ...Object.values(art.get(piece.id)!.sheet ?? {})]) if (typeof src === "string") dyeGroups.set(src, dye);
  return [[key, whole] as const, ...(back ? [[`${key}.back`, back] as const] : [])];
}));

export const siteEditions = [
  { collection: { id: permanentId("figures"), version: 1, name: "Serrian Tide Creatures and forms", description: "The Creatures and Race forms of Serrian Tide, walking in four directions.", genres: ["fantasy"], tags: ["creatures", "forms"] },
    assets: [...creatureFigures.values(), ...formFigures.values()] },
  { collection: { id: permanentId("people"), version: 1, name: "Serrian Tide people", description: "A man and a woman of every Race, with hair, beards and plain clothes for each body shape.", genres: ["fantasy"], tags: ["races", "wardrobe"] },
    assets: [...bodies.values(), ...pieces.values()] },
];
export const siteArt = (id: string) => art.get(id);
export const siteCreatureFigure = (key: string) => creatureFigures.get(key);
export const siteFormFigure = (key: string) => formFigures.get(key);
export const siteBody = (key: string, sex: Sex) => bodies.get(`${key}-${sex}`);
export const sitePiece = (alignment: string, piece: string) => pieces.get(`${alignment}/${piece}`);

/** The ready looks of a Race: a man and a woman with their hair. */
export function siteRaceLooks(key: string) {
  const race = (races as unknown as Record<string, RaceArt>)[key];
  return (["m", "f"] as const).map(sex => {
    const { hair, beard, hairColor } = race[sex], alignment = `${race.shape}-${sex}`;
    return { sex, name: sexes[sex], body: siteBody(key, sex)!, parts: [hair, beard].flatMap(piece => piece ? [sitePiece(alignment, piece)!] : []), dyes: hairColor ? { hair: hairColor } : undefined };
  });
}

// Gear is shown as long as it is worn or held, and a look never saves it. So it has no edition, and its ID is only for here.
const gearReference = (file: string) => ({ collectionId: permanentId("gear"), collectionVersion: 1, assetId: permanentId(file), assetVersion: 1 });
const slots = { clothing: "clothes", legwear: "legs", footwear: "feet", gloves: "hands", belt: "waist", outerwear: "back", headwear: "head", "body-armor": "torso", accessory: "accessory" } as const;
type WornSlot = typeof slots[keyof typeof slots];
/** Gear takes the place of plain clothes of its kind. Armor goes over them, and so does what is tied to a boot or only set on the head. */
const replaces: Partial<Record<WornSlot, SpriteComponent>> = { clothes: "clothing", legs: "legwear", feet: "footwear", hands: "gloves", waist: "belt", back: "outerwear" };
const overBoots = /\b(crampons|spurs|snowshoes)\b/i, wholeHand = /\b(gloves|gauntlets|mittens)\b/i;

/** How an Item looks when somebody of this shape wears it. */
export function siteWornGear(key: string, alignment: string, armor: boolean): ResolvedSpriteArtwork[] {
  const entry = (worn as Record<string, WornArt>)[key];
  if (!entry || !Object.hasOwn(shapes, alignment)) return [];
  const { name, hides = [] } = entry, slot = slots[entry.use as keyof typeof slots], file = `worn/${alignment}/${key}`;
  const plain = armor || overBoots.test(name) ? undefined : replaces[slot];
  const occludes = [...hides.map(component), ...(plain ? [plain] : []), ...(slot === "head" && hides.length ? ["headwear"] : [])] as NonNullable<Extract<SpriteArtwork, { kind: "layer" }>["equipment"]>["occludes"];
  const layer = (part: string, site: Omit<SiteArt, "map">, extra: object): ResolvedSpriteArtwork => ({ ref: gearReference(file + part), name, width: siteSheet.width, height: siteSheet.height, slicing: siteSheet.slicing, frames: siteSheet.frames,
    site: { map: picture(`${file}${part}.png`), ...site }, sprite: { ...walking, kind: "layer", component: "equipment", bodyFamily: alignment.slice(0, -2), alignment, locomotion: "walk", equipment: { slot, state: "worn", occludes }, ...extra } });
  return [layer("", { sheet: { ...sheetOf(file, { sheet: true, sheetBack: entry.sheetBack?.includes(alignment) }), ...(wholeHand.test(name) ? { coversHand: true } : {}) } }, {}),
    ...(entry.mapBack?.includes(alignment) ? [layer(".back", {}, { picture: "back" })] : [])];
}

const heldPixels = 192;
/** How an Item looks in somebody's hand. One picture fits every body, at the place of the hand in each pose. */
export function siteHeldGear(key: string, alignment: string, hand: "main-hand" | "off-hand"): ResolvedSpriteArtwork | null {
  const entry = (held as Record<string, HeldArt>)[key], left = hand === "off-hand";
  if (!entry || !Object.hasOwn(shapes, alignment)) return null;
  const { name, grip, size } = entry, file = `held/${key}`;
  return { ref: gearReference(`${file} ${hand}`), name, width: heldPixels * spriteDirections.length, height: heldPixels, slicing: { columns: spriteDirections.length, rows: 1, framePixels: heldPixels },
    frames: spriteDirections.map((_, index) => ({ index, anchor: [0.5, 0.5] })),
    site: { map: picture(`${file}.png`), sheet: { front: picture(`${file}.webp`), size: [size[0], size[1]], grip: [grip[0], grip[1]] } },
    sprite: { kind: "layer", component: "equipment", bodyFamily: alignment.slice(0, -2), alignment, locomotion: "walk", visualWidth: 1, visualHeight: 1.4, equipment: { slot: hand, state: "equipped" },
      // The body hides the hand on its far side.
      placement: { south: "in-front", north: "behind", west: left ? "in-front" : "behind", east: left ? "behind" : "in-front" },
      clips: spriteDirections.flatMap((direction, index) => (["idle", "move"] as const).map(motion => ({ direction, motion, frames: [index], milliseconds: 480 }))) },
    held: left ? "left" : "right" };
}
export const siteGearNames = { worn: Object.entries(worn as Record<string, WornArt>).map(([key, { name }]) => [key, name] as const), held: Object.entries(held as Record<string, HeldArt>).map(([key, { name }]) => [key, name] as const) };
export const siteRaceNames = Object.entries(races as unknown as Record<string, RaceArt>).map(([key, { name }]) => [key, name] as const);

/** What kind of color a picture takes. Only hair and plain clothes take one. */
export const siteDyeGroup = (src: string) => dyeGroups.get(src);

/** Reads one of the site's own pictures. A path that isn't in the lists doesn't exist. */
export async function readSiteImage(src: string) {
  const checked = pictures.get(src);
  if (checked === undefined) throw new WorldError("This picture is unavailable.", 404);
  const bytes = await readFile(path.join(process.cwd(), "public", src.slice(1)));
  if (checked && (bytes.length !== checked.bytes || createHash("sha256").update(bytes).digest("hex") !== checked.sha256)) {
    throw new WorldError("This built-in picture is not the one that came with the site.", 503);
  }
  return bytes;
}
