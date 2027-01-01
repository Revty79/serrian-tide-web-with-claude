import shapes from "../../../data/art/shapes.json";
import type { ResolvedSpriteArtwork } from "./sprite-appearance";
import { spriteLayerDepth, visibleSpriteLayers } from "./sprite-artwork";
import type { SpriteDye } from "./sprite-dyes";

// The realistic figure of the character sheet. It is made from the same choices as the figure on the map, and every piece has
// the same size and place, so they only have to lie on top of each other in the right order.
const size = { width: 460, height: 880 };
type Box = { x: number; y: number; width: number; height: number };
export type SheetPicture = Box & { src: string; dye?: SpriteDye; flip?: true };
export type SheetFigure = {
  /** From back to front. */
  pictures: SheetPicture[];
  /** What the whole figure needs. Long weapons can go past the usual size. */
  box: Box;
  /** Head and shoulders, for a portrait. A Creature or form has its own portrait already. */
  face: Box;
  /** Where the hit numbers 0 to 9 go. Only a person's body has them. */
  hits?: readonly (readonly [x: number, y: number])[];
};
type Shape = { grip: number[]; hits: [number, number][] };
const shapeOf = (alignment: string): Shape | undefined => (shapes as unknown as Record<string, Shape>)[alignment];

/** A portrait is a square this wide around the face. */
export const faceSize = 210;
/** How far down the face is on a figure of this shape. */
export const faceOf = (alignment: string) => shapeOf(alignment)!.hits[0][1];

/** Returns nothing for a figure that only has a picture for the map, such as an uploaded one. */
export function sheetFigure(layers: readonly ResolvedSpriteArtwork[]): SheetFigure | null {
  const body = layers.find(({ sprite }) => sprite.kind !== "layer"), front = body?.site?.sheet?.front;
  if (!body || !front) return null;
  if (body.sprite.kind === "complete") {
    const [width, height] = body.site!.sheet!.size!, box = { x: 0, y: 0, width, height };
    return { pictures: [{ src: front, ...box }], box, face: box };
  }
  const shape = shapeOf(body.sprite.alignment)!, whole = { x: 0, y: 0, ...size };
  const shown = visibleSpriteLayers(layers, "south").filter(({ sprite }) => sprite.kind !== "layer" || !sprite.picture).sort((a, b) => spriteLayerDepth(a.sprite) - spriteLayerDepth(b.sprite));
  const draw = ({ dye }: ResolvedSpriteArtwork, src: string | undefined): SheetPicture[] => src ? [{ src, ...(dye ? { dye } : {}), ...whole }] : [];
  const handCovered = shown.some(({ site }) => site?.sheet?.coversHand), closed = body.site!.sheet!.hand;
  const inHand = (layer: ResolvedSpriteArtwork): SheetPicture[] => {
    const { front: src, size: [width, height] = [0, 0], grip: [x, y] = [0, 0] } = layer.site!.sheet!, left = layer.held === "left", at = shape.grip[0] - x;
    const mirrored = left ? { flip: true as const } : {};
    return [{ src: src!, x: left ? size.width - at - width : at, y: shape.grip[1] - y, width, height, ...mirrored }, ...(closed && !handCovered ? [{ src: closed, ...whole, ...mirrored }] : [])];
  };
  const pictures = [...shown.toReversed().flatMap(layer => draw(layer, layer.site?.sheet?.back)), ...shown.flatMap(layer => layer.held ? inHand(layer) : draw(layer, layer.site?.sheet?.front))];
  const left = Math.min(...pictures.map(({ x }) => x)), top = Math.min(...pictures.map(({ y }) => y));
  return { pictures, hits: shape.hits, box: { x: left, y: top, width: Math.max(...pictures.map(({ x, width }) => x + width)) - left, height: Math.max(...pictures.map(({ y, height }) => y + height)) - top },
    face: { x: (size.width - faceSize) / 2, y: shape.hits[0][1] + 12 - faceSize / 2, width: faceSize, height: faceSize } };
}

/** The address of one of the site's own pictures. In a chosen color it is drawn first. */
export const sitePictureUrl = (src: string, dye?: SpriteDye) => dye ? `/api/artwork/figure?art=${encodeURIComponent(src.slice("/art/".length))}&dye=${encodeURIComponent(dye)}` : src;
