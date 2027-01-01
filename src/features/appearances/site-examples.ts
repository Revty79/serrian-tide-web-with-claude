import "server-only";

import { createHash } from "node:crypto";
import { artworkPackage } from "@/features/map-rendering/artwork-package";
import { writeArtworkZip } from "@/features/worlds/artwork-zip";
import { WorldError } from "@/features/worlds/world-errors";
import creatures from "../../../data/art/creatures.json";
import raceForms from "../../../data/art/race-forms.json";
import { bundledSprite } from "./bundled-sprite-artwork";
import { permanentId, readSiteImage, siteBody, siteCreatureFigure, siteFormFigure, siteGearNames, sitePiece, siteSheet, siteWornGear } from "./site-figures";
import { spriteWorkshopExamples } from "./sprite-workshop-examples";

type Example = typeof spriteWorkshopExamples[number][0];
const keyOf = (names: readonly (readonly [key: string, name: string])[], wanted: string) => names.find(([, name]) => name === wanted)![0];
const named = (list: Record<string, { name: string }>) => Object.entries(list).map(([key, { name }]) => [key, name] as const);

const pieces: Record<Example, () => ReturnType<typeof bundledSprite>[]> = {
  "body-foundations": () => [bundledSprite(siteBody("human", "m")!), bundledSprite(siteBody("human", "f")!)],
  hairstyles: () => [bundledSprite(sitePiece("human-m", "short")!)],
  "facial-hair": () => [bundledSprite(sitePiece("human-m", "beard-short")!)],
  clothing: () => [bundledSprite(sitePiece("human-m", "tunic")!)],
  accessories: () => [bundledSprite(sitePiece("human-f", "hat")!)],
  equipment: () => siteWornGear(keyOf(siteGearNames.worn, "Steel Helmet"), "human-m", true),
  creature: () => [bundledSprite(siteCreatureFigure(keyOf(named(creatures), "Wolf"))!)],
  "npc-preset": () => [bundledSprite(siteCreatureFigure(keyOf(named(creatures), "Bandit"))!)],
  "alternate-form": () => [bundledSprite(siteFormFigure(keyOf(named(raceForms), "Fox Form"))!)],
};

/** A package like the ones that people upload, with names and IDs of its own. So it can be imported beside the site's artwork. */
export async function spriteExample(name: string) {
  const example = spriteWorkshopExamples.find(([key]) => key === name);
  if (!example) throw new WorldError("This example is unavailable.", 404);
  const [key, label, description] = example, files = new Map<string, Buffer>();
  const assets = await Promise.all(pieces[key]().map(async ({ name: piece, sprite, site }, index) => {
    const bytes = await readSiteImage(site!.map), path = `images/${key}-${index + 1}.png`;
    files.set(path, bytes);
    return { ...siteSheet, id: permanentId(`example/${key}/${index}`), name: `Example: ${piece}`, tags: ["example"], file: { path, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length }, sprite };
  }));
  const manifest = artworkPackage.parse({ format: "serrian-artwork-package", version: 3, collection: { id: permanentId(`example/${key}`), version: 1, name: `Example: ${label}`, description, genres: ["fantasy"], tags: ["example"] }, assets, dependencies: [] });
  return writeArtworkZip(new Map([...files, ["manifest.json", Buffer.from(JSON.stringify(manifest, null, 2))]]));
}
