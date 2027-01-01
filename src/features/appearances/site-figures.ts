import "server-only";

import { createHash } from "node:crypto";
import { packageSprite } from "@/features/map-rendering/artwork-package";
import creatures from "../../../data/art/creatures.json";
import raceForms from "../../../data/art/race-forms.json";
import { reviewedRaceFormFamilies } from "./appearance-target";
import { type SpriteArtwork, spriteDirections, standardSpriteClips, standardSpriteColumns } from "./sprite-artwork";

// The map figures of Creatures and Race forms that ship with the site, in public/art. All of them have one sheet: a row for
// each facing and six poses in it. So a short list of names is enough, and the rest is the same for every figure.
type Figure = { name: string; family: string; locomotion: SpriteArtwork["locomotion"]; sha256: string; bytes: number };
const pixels = 128;
const license = { creator: "Revty79", copyright: "Revty79", name: "Made with Claude for Revty79", url: "https://github.com/Revty79/serrian-tide-web-with-claude/blob/main/public/art/LICENSE.txt",
  source: "Made with Claude for Revty79.", cost: "no-cost", credits: "Revty79", terms: "Made with Claude for Revty79. Please don't reuse without permission.", display: true, modify: false, recipients: true, export: false };
const sheet = {
  version: 1, kind: "object-sheet", genres: ["fantasy"], families: ["mobile", "tactical"], animations: [], autotiles: [], license, width: pixels * standardSpriteColumns, height: pixels * spriteDirections.length,
  slicing: { width: pixels, height: pixels, margin: 0, spacing: 0, columns: standardSpriteColumns, rows: spriteDirections.length, framePixels: pixels },
  frames: spriteDirections.flatMap((direction, row) => Array.from({ length: standardSpriteColumns }, (_, pose) => ({
    index: row * standardSpriteColumns + pose, name: `${direction} pose ${pose + 1}`, category: "Sprites", subcategory: "Directional movement", tags: [], footprint: [1, 1], anchor: [0.5, 0.875] }))),
};

/** The same ID on every site and after every update, because a saved look remembers it. */
function permanentId(name: string) {
  const hex = createHash("sha256").update(`serrian-tide/art/${name}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const images = new Map<string, string>();
function figure(folder: "creatures" | "forms", key: string, { name, family, locomotion, sha256, bytes }: Figure, tag: string) {
  const id = permanentId(`${folder}/${key}`), render = { path: `images/${id}-v1-render.png`, sha256, bytes };
  images.set(id, `/art/${folder}/${key}.png`);
  return packageSprite.parse({ ...sheet, id, name, tags: [tag], file: { ...render, path: `images/${id}.png` }, render,
    sprite: { kind: "complete", bodyFamily: family, alignment: family, locomotion, movementStandard: "cardinal-v1", visualWidth: 1, visualHeight: 1.4, clips: standardSpriteClips("cardinal-v1") } });
}

const creatureFigures = new Map(Object.entries(creatures as Record<string, Figure>).map(([key, entry]) => [key, figure("creatures", key, entry, "Creature")]));
const formFigures = new Map(reviewedRaceFormFamilies(Object.keys(raceForms)).map(({ formKey, bodyFamily }) => [formKey,
  figure("forms", formKey, { ...(raceForms as Record<string, Omit<Figure, "family" | "locomotion">>)[formKey], family: bodyFamily, locomotion: bodyFamily === "quadruped" ? "quadruped" : "walk" }, "Race form")]));

export const siteFigureEdition = {
  collection: { id: permanentId("figures"), version: 1, name: "Serrian Tide Creatures and forms", description: "The Creatures and Race forms of Serrian Tide, walking in four directions.", genres: ["fantasy"], tags: ["creatures", "forms"] },
  assets: [...creatureFigures.values(), ...formFigures.values()],
};
export const siteFigureImage = (id: string) => images.get(id);
export const siteCreatureFigure = (key: string) => creatureFigures.get(key);
export const siteFormFigure = (key: string) => formFigures.get(key);
