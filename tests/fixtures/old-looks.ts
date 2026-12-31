import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { artworkPackageV3 } from "@/features/map-rendering/artwork-package";
import { spriteRegistration } from "@/features/appearances/sprite-artwork";
import { resolveSpriteComposition, spriteReferenceKey, type ResolvedSpriteArtwork, type SpriteAppearance } from "@/features/appearances/sprite-appearance";
import { storyboard } from "@/features/tabletop-map/motion-sheet";

export type Look = { name: string; appearance: SpriteAppearance; gear: ResolvedSpriteArtwork[] };

const files = ["starter-v1/manifest", "movement-v1/manifest", "movement-v1/components", "movement-v1/wardrobe", "movement-v1/compact-wardrobe"];

/** Every figure that could be made before the wardrobe existed: each body and
 * finished sprite, each piece alone, everything at once, and with gear on top. */
export async function oldLooks() {
  const sheets = new Map<string, string>();
  const artworks = new Map<string, ResolvedSpriteArtwork>();
  for (const file of files) {
    const { collection, assets } = artworkPackageV3.parse(JSON.parse(await readFile(`data/sprites/${file}.json`, "utf8")));
    for (const asset of assets) {
      const ref = { collectionId: collection.id, collectionVersion: collection.version, assetId: asset.id, assetVersion: asset.version };
      const key = spriteReferenceKey(ref);
      artworks.set(key, { ref, name: asset.name, sprite: asset.sprite, width: asset.width, height: asset.height, slicing: asset.slicing, frames: asset.frames });
      sheets.set(key, path.join("public", "sprites", path.dirname(file), `${asset.id}-v${asset.version}-render.png`));
    }
  }
  const all = [...artworks.values()];
  const looks: Look[] = [];
  for (const base of all) {
    if (base.sprite.kind === "complete") looks.push({ name: base.ref.assetId, appearance: { kind: "complete", artwork: base.ref }, gear: [] });
    if (base.sprite.kind !== "body") continue;
    const fits = all.filter(part => part.sprite.kind === "layer" && spriteRegistration(part.sprite, part) === spriteRegistration(base.sprite, base));
    const parts = fits.filter(part => part.sprite.kind === "layer" && !part.sprite.equipment);
    const gear = fits.filter(part => part.sprite.kind === "layer" && part.sprite.equipment);
    const one = (list: ResolvedSpriteArtwork[], by: (part: ResolvedSpriteArtwork) => unknown) => [...new Map(list.map(part => [by(part), part])).values()];
    const outfit = one(parts, part => part.sprite.kind === "layer" && part.sprite.component);
    const kit = one(gear, part => part.sprite.kind === "layer" && part.sprite.equipment?.slot);
    const add = (label: string, worn: ResolvedSpriteArtwork[], carried: ResolvedSpriteArtwork[]) => looks.push({
      name: `${base.ref.assetId} ${label}`, appearance: { kind: "modular", body: base.ref, components: worn.map(part => part.ref) }, gear: carried,
    });
    add("alone", [], []);
    for (const part of parts) add(part.ref.assetId, [part], []);
    for (const part of gear) add(part.ref.assetId, [], [part]);
    if (outfit.length > 1) add("outfit", outfit.toReversed(), []);
    if (kit.length > 1) add("kit", [], kit);
    if (outfit.length && kit.length) add("outfit and kit", outfit, kit);
  }
  return { looks, artworks, sheets };
}

/** One fingerprint of every pose in every direction, taken from the pixels. */
export async function fingerprint({ appearance, gear }: Look, artworks: ReadonlyMap<string, ResolvedSpriteArtwork>, sheets: ReadonlyMap<string, string>) {
  const { sheet, frames } = storyboard([...resolveSpriteComposition(appearance, artworks), ...gear]);
  const { pixels, columns } = sheet;
  const parts = frames.flatMap((pose, i) => pose.map(({ ref, x, y }) => ({ ref, x, y, left: i % columns * pixels, top: Math.floor(i / columns) * pixels })));
  const image = await sharp({ create: { width: columns * pixels, height: Math.ceil(frames.length / columns) * pixels, channels: 4, background: "#00000000" } })
    .composite(await Promise.all(parts.map(async ({ ref, x, y, left, top }) => ({
      input: await sharp(sheets.get(spriteReferenceKey(ref))!).extract({ left: x, top: y, width: pixels, height: pixels }).png().toBuffer(), left, top,
    })))).raw().toBuffer();
  return createHash("sha256").update(JSON.stringify(sheet)).update(image).digest("hex");
}
