import { createHash } from "node:crypto";
import sharp from "sharp";
import { artworkPackageV3 } from "@/features/map-rendering/artwork-package";
import type { ResolvedSpriteArtwork, SpriteReference } from "@/features/appearances/sprite-appearance";
import { spriteDirections, standardSpriteClips, type SpriteArtwork, type SpriteDirection } from "@/features/appearances/sprite-artwork";
import { ownArtworkLicense } from "@/features/worlds/artwork-intake";

// Plain shapes that stand in for the real art. They are only for tests and
// never ship with the site.
type Shade = readonly [dark: number, light: number] | readonly [red: number, green: number, blue: number];
type Pen = { box: (x0: number, y0: number, x1: number, y1: number, shade: Shade) => void; oval: (x: number, y: number, rx: number, ry: number, shade: Shade) => void };
type Pose = { facing: SpriteDirection; side: -1 | 0 | 1; step: number; bob: number };
type Layer = Omit<Extract<SpriteArtwork, { kind: "layer" }>, "kind" | "bodyFamily" | "alignment" | "locomotion" | "visualWidth" | "visualHeight" | "clips" | "movementStandard">;
type Drawing = { sprite: "body" | Layer; draw: (pen: Pen, pose: Pose) => void };

const steps = [[0, 0], [9, -2], [3, -1], [-9, -2], [-3, -1], [0, 1]] as const;
const buckle: Shade = [201, 162, 39];

const legs = (pen: Pen, { side, step }: Pose, wide: number, from: number, to: number, shade: Shade) => {
  for (const leg of [-1, 1]) {
    const x = side ? 128 + leg * step : 128 + leg * 15, lift = side ? 0 : Math.max(0, leg * step);
    pen.box(x - wide, from, x + wide, to - lift, shade);
  }
};
const arms = (pen: Pen, { side, step, bob }: Pose, from: number, to: number, shade: Shade) => {
  if (side) pen.box(121 - step, from + bob, 135 - step, to + bob, shade);
  else for (const arm of [-1, 1]) pen.box(128 + arm * 39 - 8, from + bob, 128 + arm * 39 + 8, to + bob + arm * step / 3, shade);
};
const torso = (pen: Pen, { side, bob }: Pose, extra: number, from: number, to: number, shade: Shade) =>
  pen.box(128 - (side ? 20 : 31) - extra, from + bob, 128 + (side ? 20 : 31) + extra, to + bob, shade);
const back: Record<string, SpriteDirection[]> = { hiddenFacings: ["north"] };

const drawings: Record<string, Drawing> = {
  body: { sprite: "body", draw(pen, pose) {
    legs(pen, pose, 10, 150, 224, [90, 190]);
    arms(pen, pose, 100, 160, [90, 190]);
    torso(pen, pose, 0, 96, 160, [100, 200]);
    pen.oval(128 + pose.side * 3, 68 + pose.bob, pose.side ? 24 : 27, 30, [110, 215]);
    if (pose.facing === "north") pen.oval(128, 86 + pose.bob, 15, 9, [90, 160]);
    // Underwear. Not exactly grey, so the skin colour leaves it alone.
    torso(pen, pose, 0, 146, 166, [226, 222, 214]);
  } },
  eyes: { sprite: { component: "eyes", dyeGroup: "eyes", ...back }, draw(pen, { side, bob }) {
    for (const eye of side ? [side] : [-1, 1]) {
      pen.box(128 + eye * 12 - 5, 64 + bob, 128 + eye * 12 + 5, 71 + bob, [250, 249, 246]);
      pen.box(128 + eye * 12 - 2, 64 + bob, 128 + eye * 12 + 3, 71 + bob, [60, 150]);
    }
  } },
  brows: { sprite: { component: "eyebrows", dyeGroup: "hair", ...back }, draw(pen, { side, bob }) {
    for (const eye of side ? [side] : [-1, 1]) pen.box(128 + eye * 12 - 7, 56 + bob, 128 + eye * 12 + 7, 60 + bob, [60, 120]);
  } },
  "long-hair": { sprite: { component: "hair", dyeGroup: "hair" }, draw(pen, { facing, side, bob }) {
    pen.oval(128 - side * 4, 48 + bob, 32, 20, [70, 210]);
    if (facing === "north") pen.box(98, 48 + bob, 158, 128 + bob, [70, 200]);
    else if (side) pen.box(128 - side * 30 - 9, 48 + bob, 128 - side * 30 + 13, 122 + bob, [70, 200]);
    else for (const lock of [-1, 1]) pen.box(128 + lock * 30 - 7, 48 + bob, 128 + lock * 30 + 7, 120 + bob, [70, 200]);
  } },
  "long-hair.back": { sprite: { component: "hair", dyeGroup: "hair", picture: "back", ...back }, draw(pen, { bob }) { pen.box(94, 46 + bob, 162, 118 + bob, [40, 120]); } },
  "long-hair.short": { sprite: { component: "hair", dyeGroup: "hair", picture: "short" }, draw(pen, { bob }) {
    for (const lock of [-1, 1]) pen.box(128 + lock * 28 - 5, 62 + bob, 128 + lock * 28 + 5, 84 + bob, [70, 200]);
  } },
  beard: { sprite: { component: "facial-hair", dyeGroup: "hair", ...back }, draw(pen, { side, bob }) { pen.oval(128 + side * 10, 92 + bob, side ? 14 : 20, 15, [70, 200]); } },
  trousers: { sprite: { component: "legwear", dyeGroup: "cloth" }, draw(pen, pose) { legs(pen, pose, 13, 152, 210, [80, 190]); torso(pen, pose, 1, 148, 172, [80, 190]); } },
  boots: { sprite: { component: "footwear", dyeGroup: "leather" }, draw(pen, pose) { legs(pen, pose, 15, 192, 227, [60, 180]); } },
  shirt: { sprite: { component: "clothing", dyeGroup: "cloth" }, draw(pen, pose) { torso(pen, pose, 4, 94, 164, [90, 220]); arms(pen, pose, 98, 140, [90, 220]); } },
  robe: { sprite: { component: "clothing", dyeGroup: "cloth", hides: ["legwear"] }, draw(pen, pose) { torso(pen, pose, 5, 94, 212, [80, 215]); arms(pen, pose, 98, 150, [80, 215]); } },
  gloves: { sprite: { component: "gloves", dyeGroup: "leather" }, draw(pen, pose) { arms(pen, pose, 144, 164, [60, 180]); } },
  belt: { sprite: { component: "belt", dyeGroup: "leather" }, draw(pen, pose) { torso(pen, pose, 6, 146, 156, [50, 160]); torso(pen, pose, -24, 144, 158, buckle); } },
  cloak: { sprite: { component: "outerwear", dyeGroup: "cloth" }, draw(pen, { facing, side, bob }) {
    if (facing === "north") pen.box(76, 92 + bob, 180, 206 + bob, [70, 200]);
    else if (side) pen.box(128 - side * 26 - 16, 92 + bob, 128 - side * 26 + 16, 204 + bob, [70, 200]);
    else for (const edge of [-1, 1]) pen.box(128 + edge * 40 - 12, 92 + bob, 128 + edge * 40 + 12, 130 + bob, [70, 200]);
    if (facing !== "north") pen.oval(128 + side * 14, 102 + bob, 8, 6, buckle);
  } },
  "cloak.back": { sprite: { component: "outerwear", dyeGroup: "cloth", picture: "back", ...back }, draw(pen, { side, bob }) { pen.box((side > 0 ? 84 : 74), 94 + bob, (side < 0 ? 172 : 182), 208 + bob, [40, 120]); } },
  hat: { sprite: { component: "headwear", dyeGroup: "leather", shortHair: true }, draw(pen, { bob }) { pen.oval(128, 46 + bob, 48, 9, [60, 190]); pen.box(104, 20 + bob, 152, 46 + bob, [60, 190]); } },
  hood: { sprite: { component: "headwear", dyeGroup: "cloth", hides: ["hair"] }, draw(pen, { bob }) { pen.oval(128, 44 + bob, 36, 24, [70, 200]); } },
  "elf-ears": { sprite: { component: "ears", dyeGroup: "skin", onlyFor: ["elflike", "half-elven", "winged-elf"] }, draw(pen, { bob }) {
    for (const ear of [-1, 1]) pen.box(128 + ear * 32 - 8, 56 + bob, 128 + ear * 32 + 8, 66 + bob, [120, 210]);
  } },
  "gear-cuirass": { sprite: { component: "equipment", equipment: { slot: "torso", state: "worn" } }, draw(pen, pose) { torso(pen, pose, 7, 94, 144, [74, 96, 128]); } },
  "gear-greaves": { sprite: { component: "equipment", equipment: { slot: "feet", state: "worn", occludes: ["footwear"] } }, draw(pen, pose) { legs(pen, pose, 16, 186, 228, [98, 104, 122]); } },
  "gear-sword": { sprite: { component: "equipment", equipment: { slot: "main-hand", state: "wielded" }, placement: { west: "behind", north: "behind" } }, draw(pen, { side, bob }) { pen.box((side || 1) * 46 + 124, 92 + bob, (side || 1) * 46 + 132, 172 + bob, [176, 190, 202]); } },
};
/** Pieces with more than one picture. */
const joined: Record<string, Partial<Record<"back" | "short", string>>> = {
  "long-hair": { back: "long-hair.back", short: "long-hair.short" }, cloak: { back: "cloak.back" },
};
export const wardrobeGear = ["gear-cuirass", "gear-greaves", "gear-sword"] as const;

function sheetFor(draw: Drawing["draw"], hidden: readonly SpriteDirection[], size: number) {
  const width = size * 6, rgba = Buffer.alloc(width * size * 4 * 4), scale = size / 256;
  for (const [row, facing] of spriteDirections.entries()) for (const [column, [step, bob]] of steps.entries()) {
    if (hidden.includes(facing)) continue;
    const plot = (x0: number, y0: number, x1: number, y1: number, shade: Shade, inside: (x: number, y: number) => boolean) => {
      for (let y = Math.max(0, Math.round(y0 * scale)); y < Math.min(size, Math.round(y1 * scale)); y++) for (let x = Math.max(0, Math.round(x0 * scale)); x < Math.min(size, Math.round(x1 * scale)); x++) {
        if (!inside((x + .5) / scale, (y + .5) / scale)) continue;
        const across = Math.sin(Math.PI * ((x + .5) / scale - x0) / (x1 - x0));
        const colour = shade.length === 3 ? shade.map(value => Math.round(value * (.72 + .28 * across))) : Array(3).fill(Math.round(shade[0] + (shade[1] - shade[0]) * across));
        rgba.set([...colour, 255], ((row * size + y) * width + column * size + x) * 4);
      }
    };
    draw({
      box: (x0, y0, x1, y1, shade) => plot(x0, y0, x1, y1, shade, () => true),
      oval: (x, y, rx, ry, shade) => plot(x - rx, y - ry, x + rx, y + ry, shade, (px, py) => ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 <= 1),
    }, { facing, side: facing === "west" ? -1 : facing === "east" ? 1 : 0, step, bob });
  }
  return sharp(rgba, { raw: { width, height: size * 4, channels: 4 } }).png().toBuffer();
}

const uuid = (text: string) => {
  const hash = createHash("sha256").update(text).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

/** One body with something for every place, as a collection that can be imported. */
export async function wardrobeFixture({ family = "standard-build", seed = "wardrobe", size = 256 as 64 | 128 | 256 } = {}) {
  const files = new Map<string, Buffer>(), id = (key: string) => uuid(`${seed} ${family} ${key}`);
  const assets = await Promise.all(Object.entries(drawings).map(async ([key, { sprite, draw }]) => {
    const shared = { bodyFamily: family, alignment: `placeholder-${family}`, locomotion: "walk" as const, visualWidth: 1, visualHeight: 1.4, movementStandard: "cardinal-v1" as const, clips: standardSpriteClips("cardinal-v1") };
    const pictures = joined[key] && Object.fromEntries(Object.entries(joined[key]).map(([role, other]) => [role, { id: id(other), version: 1 }]));
    const image = await sheetFor(draw, sprite === "body" ? [] : sprite.hiddenFacings ?? [], size), path = `images/${key.replaceAll(".", "-")}.png`;
    files.set(path, image);
    const file = (name: string) => ({ path: name, sha256: createHash("sha256").update(image).digest("hex"), bytes: image.length });
    return {
      id: id(key), version: 1, kind: "object-sheet" as const, name: `Placeholder ${key.replace(/[.-]/g, " ")}`, genres: [], tags: ["Sprites"], file: file(path),
      width: size * 6, height: size * 4, slicing: { width: size, height: size, margin: 0, spacing: 0, columns: 6, rows: 4, framePixels: size },
      frames: Array.from({ length: 24 }, (_, index) => ({ index, name: `Pose ${index + 1}`, category: "Sprites", subcategory: "", tags: [], footprint: [1, 1] as [number, number], anchor: [.5, .875] as [number, number] })),
      families: ["tactical" as const], animations: [], autotiles: [], license: ownArtworkLicense("Serrian Tide tests", true),
      sprite: sprite === "body" ? { ...shared, kind: "body" as const, wardrobe: true as const, dyeGroup: "skin" as const } : { ...shared, kind: "layer" as const, ...sprite, ...(pictures ? { pictures } : {}) },
    };
  }));
  const manifest = artworkPackageV3.parse({
    format: "serrian-artwork-package", version: 3, collection: { id: id("collection"), version: 1, name: `Placeholder wardrobe ${family}`, description: "Test shapes", genres: [], tags: [] }, assets, dependencies: [],
  });
  const artworks = Object.fromEntries(manifest.assets.map((asset, i) => {
    const ref: SpriteReference = { collectionId: manifest.collection.id, collectionVersion: 1, assetId: asset.id, assetVersion: 1 };
    const { name, sprite, width, height, slicing, frames } = asset;
    return [Object.keys(drawings)[i], { ref, name, sprite, width, height, slicing, frames } satisfies ResolvedSpriteArtwork];
  }));
  return { manifest, files, artworks, image: (key: string) => files.get(`images/${key.replaceAll(".", "-")}.png`)! };
}
