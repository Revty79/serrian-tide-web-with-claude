import "server-only";

import sharp, { type OverlayOptions } from "sharp";
import { readPixelArtworkObject } from "@/features/worlds/artwork-library-service";
import { WorldError } from "@/features/worlds/world-errors";
import { bundledSpriteAsset, readBundledSpriteImage } from "./bundled-sprite-artwork";
import { spriteReferenceKey, type ResolvedSpriteArtwork, type spriteFrame, type SpriteReference } from "./sprite-appearance";
import { spriteClip, type SpriteArtwork } from "./sprite-artwork";
import { dyePixels, hasDye, type SpriteDye } from "./sprite-dyes";

export type SpritePose = ReturnType<typeof spriteFrame>;
/** Lists, small pictures and the map don't need more than this for each pose. */
export const smallSpritePixels = 128;

// Only the site's own published art is kept in memory. Every request is still
// authorized first, so a hit here never gives anyone access.
const limit = 32 * 1024 * 1024;
const kept = new Map<string, { result: Promise<Buffer>; bytes: number }>();
export function keepPublicImage(key: string, make: () => Promise<Buffer>) {
  const hit = kept.get(key);
  if (hit) {
    kept.delete(key);
    kept.set(key, hit);
    return hit.result;
  }
  const entry = { result: make(), bytes: 0 };
  kept.set(key, entry);
  void entry.result.then(image => {
    entry.bytes = image.length;
    let total = [...kept.values()].reduce((sum, item) => sum + item.bytes, 0);
    for (const [oldest, item] of kept) {
      if (total <= limit) break;
      if (!item.bytes) continue;
      kept.delete(oldest);
      total -= item.bytes;
    }
  }, () => { if (kept.get(key) === entry) kept.delete(key); });
  return entry.result;
}

/** The one place where art is coloured. The caller has already checked that this
 * person may see the artwork. */
export async function spriteSheet(ref: SpriteReference, sprite: SpriteArtwork, dye?: SpriteDye): Promise<Buffer> {
  const bundled = !!bundledSpriteAsset(ref);
  const read = () => bundled ? readBundledSpriteImage(ref) : readPixelArtworkObject(ref.assetId, ref.assetVersion);
  if (!dye) return read();
  const group = sprite.kind === "complete" ? undefined : sprite.dyeGroup;
  if (!group || !hasDye(group, dye)) throw new WorldError("Choose a colour that this piece can take.", 400);
  const colour = async () => {
    const { data, info } = await sharp(await read()).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    dyePixels(data, group, dye);
    return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  };
  return bundled ? keepPublicImage(`${spriteReferenceKey(ref)} ${dye}`, colour) : colour();
}

const empty = (width: number, height: number) => sharp({ create: { width, height, channels: 4, background: "#00000000" } });

/** Stacks each pose and puts the poses side by side. Colour comes first, then
 * the stack, and only then a smaller size. */
export async function drawPoses(poses: readonly SpritePose[], columns: number, pixels: number) {
  const cuts = new Map<string, Promise<Buffer>>();
  const sheets = new Map<string, Promise<Buffer>>();
  const source = poses[0][0].pixels;
  function cut({ ref, sprite, dye, x, y, pixels: size }: SpritePose[number]) {
    if (size !== source) throw new WorldError("The pieces of this figure don't have the same size.", 409);
    const sheet = `${spriteReferenceKey(ref)} ${dye}`, key = `${sheet} ${x} ${y}`;
    if (!sheets.has(sheet)) sheets.set(sheet, spriteSheet(ref, sprite, dye));
    if (!cuts.has(key)) cuts.set(key, sheets.get(sheet)!.then(image => sharp(image).extract({ left: x, top: y, width: size, height: size }).png().toBuffer()));
    return cuts.get(key)!;
  }
  const at = (i: number) => ({ left: i % columns * pixels, top: Math.floor(i / columns) * pixels });
  const parts: OverlayOptions[] = [];
  for (const [i, pose] of poses.entries()) {
    const layers = await Promise.all(pose.map(cut));
    if (pixels === source) parts.push(...layers.map(input => ({ input, ...at(i) })));
    else parts.push({ input: await sharp(await empty(source, source).composite(layers.map(input => ({ input }))).png().toBuffer()).resize(pixels, pixels).png().toBuffer(), ...at(i) });
  }
  return empty(pixels * columns, pixels * Math.ceil(poses.length / columns)).composite(parts).png().toBuffer();
}

/** One standing pose of a piece, for lists. */
export async function smallSprite(image: Buffer, { sprite, slicing }: Pick<ResolvedSpriteArtwork, "sprite" | "slicing">) {
  const facing = sprite.clips.find(clip => clip.motion === "idle" && !(sprite.kind === "layer" && sprite.hiddenFacings?.includes(clip.direction)))?.direction ?? "south";
  const [frame] = spriteClip(sprite, facing, "idle").frames;
  const size = slicing.framePixels, pixels = Math.min(size, smallSpritePixels);
  const pose = sharp(image).extract({ left: frame % slicing.columns * size, top: Math.floor(frame / slicing.columns) * size, width: size, height: size });
  return (pixels === size ? pose : pose.resize(pixels, pixels)).png().toBuffer();
}
