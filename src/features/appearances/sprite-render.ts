import "server-only";

import sharp, { type OverlayOptions } from "sharp";
import { readPixelArtworkObject } from "@/features/worlds/artwork-library-service";
import { WorldError } from "@/features/worlds/world-errors";
import { bundledSpriteAsset, bundledSpriteImage } from "./bundled-sprite-artwork";
import type { SheetFigure } from "./sheet-figure";
import { readSiteImage, siteDyeGroup } from "./site-figures";
import { spriteReferenceKey, type ResolvedSpriteArtwork, type SiteArt, type spriteFrame, type SpriteReference } from "./sprite-appearance";
import { spriteClip, type SpriteArtwork } from "./sprite-artwork";
import { dyePixels, hasDye, type SpriteDye, type SpriteDyeGroup } from "./sprite-dyes";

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

/** The one place where art is coloured. */
async function colour(image: Buffer, group: SpriteDyeGroup | undefined, dye: SpriteDye) {
  if (!group || !hasDye(group, dye)) throw new WorldError("Choose a color that this piece can take.", 400);
  const { data, info } = await sharp(image).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  dyePixels(data, group, dye);
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

/** One of the site's own pictures, in a chosen colour or as it was drawn. */
export const sitePicture = (src: string, dye?: SpriteDye) => dye ? keepPublicImage(`${src} ${dye}`, async () => colour(await readSiteImage(src), siteDyeGroup(src), dye)) : readSiteImage(src);

/** The sheet of one piece for the map. The caller has already checked that this person may see the artwork. */
export async function spriteSheet(ref: SpriteReference, sprite: SpriteArtwork, dye?: SpriteDye, site?: SiteArt): Promise<Buffer> {
  const bundled = bundledSpriteAsset(ref), own = site?.map ?? (bundled && bundledSpriteImage(bundled));
  if (own) return sitePicture(own, dye);
  const image = await readPixelArtworkObject(ref.assetId, ref.assetVersion);
  return dye ? colour(image, sprite.kind === "complete" ? undefined : sprite.dyeGroup, dye) : image;
}

const empty = (width: number, height: number) => sharp({ create: { width, height, channels: 4, background: "#00000000" } });

/** Stacks each pose and puts the poses side by side. Colour comes first, then
 * the stack, and only then a smaller size. Something long in a hand needs more
 * room around the figure, and then every pose gets that room. */
export async function drawPoses(poses: readonly SpritePose[], columns: number, pixels: number) {
  const cuts = new Map<string, Promise<Buffer>>();
  const sheets = new Map<string, Promise<Buffer>>();
  const figure = poses[0].find(part => !part.place)!.pixels, source = poses.some(pose => pose.some(part => part.place)) ? figure * 1.5 : figure, border = (source - figure) / 2;
  function cut({ ref, sprite, dye, site, x, y, pixels: size, place }: SpritePose[number]) {
    if (!place && size !== figure) throw new WorldError("The pieces of this figure don't have the same size.", 409);
    const sheet = `${spriteReferenceKey(ref)} ${dye}`, key = `${sheet} ${x} ${y} ${place?.flip}`;
    if (!sheets.has(sheet)) sheets.set(sheet, spriteSheet(ref, sprite, dye, site));
    if (!cuts.has(key)) cuts.set(key, sheets.get(sheet)!.then(image => sharp(image).extract({ left: x, top: y, width: size, height: size }).flop(!!place?.flip).png().toBuffer()));
    return cuts.get(key)!;
  }
  /** One piece at its place. The empty edge of something held can reach past the picture, and that part is cut off. */
  async function put(part: SpritePose[number]): Promise<OverlayOptions> {
    const input = await cut(part), left = border + Math.round((part.place?.x ?? 0) * figure), top = border + Math.round((part.place?.y ?? 0) * figure);
    const x = Math.max(0, -left), y = Math.max(0, -top), width = Math.min(part.pixels - x, source - left - x), height = Math.min(part.pixels - y, source - top - y);
    if (width === part.pixels && height === part.pixels) return { input, left, top };
    return { input: await sharp(input).extract({ left: x, top: y, width, height }).png().toBuffer(), left: left + x, top: top + y };
  }
  const at = (i: number) => ({ left: i % columns * pixels, top: Math.floor(i / columns) * pixels });
  const parts: OverlayOptions[] = [];
  for (const [i, pose] of poses.entries()) {
    const layers = await Promise.all(pose.map(put)), corner = at(i);
    if (pixels === source) parts.push(...layers.map(layer => ({ input: layer.input, left: corner.left + layer.left!, top: corner.top + layer.top! })));
    else parts.push({ input: await sharp(await empty(source, source).composite(layers).png().toBuffer()).resize(pixels, pixels).png().toBuffer(), ...corner });
  }
  return empty(pixels * columns, pixels * Math.ceil(poses.length / columns)).composite(parts).png().toBuffer();
}

/** The realistic figure as one picture, for print. Its hit numbers are added there, because they follow the page. */
export async function drawSheetFigure({ pictures, box }: SheetFigure) {
  const layers = await Promise.all(pictures.map(async ({ src, dye, flip, x, y }) => ({ input: await sharp(await sitePicture(src, dye)).flop(!!flip).png().toBuffer(), left: Math.round(x - box.x), top: Math.round(y - box.y) })));
  return empty(Math.ceil(box.width), Math.ceil(box.height)).composite(layers).png().toBuffer();
}

/** One standing pose of a piece, for lists. */
export async function smallSprite(image: Buffer, { sprite, slicing }: Pick<ResolvedSpriteArtwork, "sprite" | "slicing">) {
  const facing = sprite.clips.find(clip => clip.motion === "idle" && !(sprite.kind === "layer" && sprite.hiddenFacings?.includes(clip.direction)))?.direction ?? "south";
  const [frame] = spriteClip(sprite, facing, "idle").frames;
  const size = slicing.framePixels, pixels = Math.min(size, smallSpritePixels);
  const pose = sharp(image).extract({ left: frame % slicing.columns * size, top: Math.floor(frame / slicing.columns) * size, width: size, height: size });
  return (pixels === size ? pose : pose.resize(pixels, pixels)).png().toBuffer();
}
