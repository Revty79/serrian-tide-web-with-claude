import { z } from "zod";
import shapes from "../../../data/art/shapes.json";
import { hasDye, spriteDye, usualDye, type SpriteDye } from "./sprite-dyes";
import { allowedCategories, spriteBodyFamily, spriteCategories, spriteClip, spriteDisplayName, spriteLayerDepth, spriteLayersForDirection, spritePictures, spriteRegistration, type SpriteArtwork, type SpriteDirection, type SpriteMotion, type SpriteSheetLayout } from "./sprite-artwork";

const version = z.number().int().min(1).max(1000000);
export const spriteReference = z.strictObject({
  collectionId: z.uuid(),
  collectionVersion: version,
  assetId: z.uuid(),
  assetVersion: version,
});
export type SpriteReference = z.infer<typeof spriteReference>;
const illustration = spriteReference.nullable().optional();
export const illustrationOnly = z.strictObject({ version: z.literal(1), illustration: spriteReference.nullable() });
export type IllustrationOnly = z.infer<typeof illustrationOnly>;

const modularAppearance = z.strictObject({ kind: z.literal("modular"), body: spriteReference, components: z.array(spriteReference).max(spriteCategories.length),
  dyes: z.partialRecord(z.enum(["body", ...spriteCategories]), spriteDye).optional() });
export const spriteAppearance = z.discriminatedUnion("kind", [z.strictObject({ kind: z.literal("complete"), artwork: spriteReference }), modularAppearance]);
export type SpriteAppearance = z.infer<typeof spriteAppearance>;
export type ModularAppearance = z.infer<typeof modularAppearance>;

export const spriteAppearanceSet = z.strictObject({
  version: z.literal(1),
  illustration,
  primary: spriteAppearance.nullable(),
  forms: z.array(z.strictObject({ id: z.uuid(), name: spriteDisplayName, formKey: z.string().min(1).max(120).optional(), artwork: spriteAppearance })).max(12),
}).superRefine(({ forms }, context) => {
  const ids = new Set<string>(), names = new Set<string>(), links = new Set<string>();
  for (const [index, form] of forms.entries()) {
    const name = form.name.toLowerCase();
    if (ids.has(form.id) || names.has(name) || (form.formKey && links.has(form.formKey))) {
      context.addIssue({ code: "custom", message: "Give each appearance a different name and link any existing form only once.", path: ["forms", index] });
    }
    ids.add(form.id);
    names.add(name);
    if (form.formKey) links.add(form.formKey);
  }
});
export type SpriteAppearanceSet = z.infer<typeof spriteAppearanceSet>;
export const appearanceDraftCommand = z.strictObject({ revision: z.number().int().min(0).max(2147483646), document: spriteAppearanceSet.nullable() });
export type AppearanceDraftCommand = z.infer<typeof appearanceDraftCommand>;

export const equipmentSpriteAppearance = z.strictObject({
  version: z.literal(1),
  illustration,
  variants: z.array(spriteReference).max(32),
}).superRefine(({ variants }, context) => {
  if (new Set(variants.map(spriteReferenceKey)).size !== variants.length) {
    context.addIssue({ code: "custom", path: ["variants"], message: "Choose each equipment sprite once." });
  }
});
export type EquipmentSpriteAppearance = z.infer<typeof equipmentSpriteAppearance>;

export const raceSpriteFoundation = z.strictObject({
  version: z.literal(1),
  illustration,
  bodyFamily: spriteBodyFamily,
  /** The looks someone of this Race starts with, such as a man and a woman. The first one is used when none fits better. */
  looks: z.array(z.strictObject({ name: spriteDisplayName, sex: z.enum(["m", "f"]).optional(), look: modularAppearance })).max(12),
  library: z.array(spriteReference).max(128).optional(),
  optionalComponents: z.array(z.enum(spriteCategories)).max(spriteCategories.length),
  forms: z.array(z.strictObject({
    formKey: z.string().min(1).max(120), bodyFamily: spriteBodyFamily, defaultArtwork: spriteReference.nullable().optional(),
  })).max(24),
}).superRefine((foundation, context) => {
  if (new Set(foundation.optionalComponents).size !== foundation.optionalComponents.length || new Set(foundation.forms.map(form => form.formKey)).size !== foundation.forms.length) {
    context.addIssue({ code: "custom", message: "List each appearance category and form only once." });
  }
  if (new Set(foundation.looks.map(({ name }) => name.toLowerCase())).size !== foundation.looks.length) {
    context.addIssue({ code: "custom", message: "Give each starting look a different name.", path: ["looks"] });
  }
  if (foundation.library && new Set(foundation.library.map(spriteReferenceKey)).size !== foundation.library.length) {
    context.addIssue({ code: "custom", message: "Keep each artwork version once in the race library.", path: ["library"] });
  }
});
export type RaceSpriteFoundation = z.infer<typeof raceSpriteFoundation>;

/** The look a Character of this Race starts with. Sex is a free text, so only a clear answer chooses between a man and a woman. */
export function raceStartingLook(foundation: RaceSpriteFoundation | null | undefined, sex = ""): ModularAppearance | null {
  const wanted = /^\s*(f|w)/i.test(sex) ? "f" : /^\s*m/i.test(sex) ? "m" : undefined;
  return (foundation?.looks.find(entry => wanted && entry.sex === wanted) ?? foundation?.looks[0])?.look ?? null;
}

/** What is left of a chosen look when somebody changes to another Race. A body belongs to its Race, so the same body of the
 * new Race takes its place. Hair and clothes stay, because they fit every Race of this shape. */
export function lookForRace(look: SpriteAppearance | null, from: RaceSpriteFoundation | null | undefined, to: RaceSpriteFoundation | null | undefined): SpriteAppearance | null {
  if (!look || !to || from?.bodyFamily !== to.bodyFamily) return null;
  const is = (body: SpriteReference) => look.kind === "modular" && spriteReferenceKey(look.body) === spriteReferenceKey(body), was = from.looks.find(entry => is(entry.look.body));
  if (look.kind === "complete" || !was || to.looks.some(entry => is(entry.look.body))) return look;
  const now = to.looks.find(({ sex, look: { body } }) => sex === was.sex && body.collectionId === look.body.collectionId);
  return now ? { ...look, body: now.look.body } : null;
}

export function spriteReferenceKey(reference: SpriteReference) {
  return `${reference.collectionId}:${reference.collectionVersion}:${reference.assetId}:${reference.assetVersion}`;
}

export function spriteAppearanceReferences(appearance: SpriteAppearance) {
  return appearance.kind === "complete" ? [appearance.artwork] : [appearance.body, ...appearance.components];
}

/** The other pictures a piece needs, such as the part of a cloak behind the body. */
export function spritePictureReferences(ref: SpriteReference, sprite: SpriteArtwork): SpriteReference[] {
  if (sprite.kind !== "layer" || !sprite.pictures) return [];
  const { pictures } = sprite;
  return spritePictures.flatMap(role => pictures[role] ? [{ ...ref, assetId: pictures[role].id, assetVersion: pictures[role].version }] : []);
}

/** Where the pictures of a piece are that comes with the site. Its sheet pictures are for the realistic figure of the character sheet. */
export type SiteArt = {
  map: string;
  sheet?: { front?: string; back?: string; hand?: string; size?: [width: number, height: number]; grip?: [x: number, y: number]; coversHand?: boolean };
  /** A Race's standard look on one picture, for lists. */
  face?: string;
};
export type ResolvedSpriteArtwork = SpriteSheetLayout & {
  ref: SpriteReference;
  name: string;
  sprite: SpriteArtwork;
  dye?: SpriteDye;
  site?: SiteArt;
  /** Held in this hand, so it follows the hand in every pose. */
  held?: "left" | "right";
};

export type AppearanceRules = Pick<RaceSpriteFoundation, "bodyFamily" | "optionalComponents">;

/** Whether a Race can wear this body or piece at all. */
export function fitsRace(sprite: SpriteArtwork, rules: Pick<AppearanceRules, "bodyFamily">) { return sprite.bodyFamily === rules.bodyFamily; }

/** Whether a piece of gear was drawn for this body. What is held fits every pose of its body shape. */
export function fitsBody(gear: ResolvedSpriteArtwork, body: ResolvedSpriteArtwork) {
  return gear.held ? gear.sprite.alignment === body.sprite.alignment && !!body.site : spriteRegistration(gear.sprite, gear) === spriteRegistration(body.sprite, body);
}

type Dyes = Extract<SpriteAppearance, { kind: "modular" }>["dyes"];
/** Skin follows the body, and eyebrows and beard follow the hair, until the
 * player gives them a colour of their own. */
export function chosenDye(sprite: SpriteArtwork, dyes: Dyes): SpriteDye | undefined {
  if (sprite.kind === "complete" || !sprite.dyeGroup) return undefined;
  const group = sprite.dyeGroup;
  const own = dyes?.[sprite.kind === "body" ? "body" : sprite.component];
  const shared = group === "skin" ? dyes?.body : group === "hair" ? dyes?.hair : undefined;
  return own ?? (shared && hasDye(group, shared) ? shared : (sprite.kind === "layer" ? sprite.usualDye : undefined) ?? usualDye(group));
}

/** Drops colours that no longer belong to a chosen piece. */
export function matchingDyes(appearance: SpriteAppearance, artworks: ReadonlyMap<string, ResolvedSpriteArtwork>): SpriteAppearance {
  if (appearance.kind === "complete" || !appearance.dyes) return appearance;
  const { dyes, ...rest } = appearance;
  const kept = Object.entries(dyes).filter(([place, key]) => spriteAppearanceReferences(appearance).some(ref => {
    const sprite = artworks.get(spriteReferenceKey(ref))?.sprite;
    return sprite && takesDye(sprite, place, key);
  }));
  return kept.length ? { ...rest, dyes: Object.fromEntries(kept) } : rest;
}
function takesDye(sprite: SpriteArtwork, place: string, key: SpriteDye) {
  return sprite.kind !== "complete" && place === (sprite.kind === "body" ? "body" : sprite.component) && !!sprite.dyeGroup && hasDye(sprite.dyeGroup, key);
}

/** Callers must resolve exact artwork under the viewer's current authorization. */
export function resolveSpriteComposition(appearance: SpriteAppearance, artworks: ReadonlyMap<string, ResolvedSpriteArtwork>, rules?: AppearanceRules) {
  const layers = spriteAppearanceReferences(appearance).map(ref => {
    const asset = artworks.get(spriteReferenceKey(ref));
    if (!asset) throw new Error("This exact artwork version is unavailable.");
    return asset;
  });
  const dyes = appearance.kind === "modular" ? appearance.dyes : undefined;
  for (const [place, key] of Object.entries(dyes ?? {})) {
    if (!layers.some(({ sprite }) => takesDye(sprite, place, key))) throw new Error("Choose a color that this piece can take.");
  }
  const dyed = (asset: ResolvedSpriteArtwork) => {
    const dye = chosenDye(asset.sprite, dyes);
    return dye ? { ...asset, dye } : asset;
  };
  const [base, ...components] = layers;
  if (base.sprite.kind !== (appearance.kind === "complete" ? "complete" : "body")) throw new Error("Choose a complete sprite or a compatible body base.");
  if (rules && !fitsRace(base.sprite, rules)) throw new Error("That appearance does not fit the selected body family.");
  const registration = spriteRegistration(base.sprite, base);
  const selected = new Set<string>();
  const allowed = rules && allowedCategories(rules.optionalComponents);
  const ordered = components.map(asset => {
    const { sprite } = asset;
    if (sprite.kind !== "layer" || spriteRegistration(sprite, asset) !== registration) throw new Error("That component does not match the body's frames and alignment.");
    if (sprite.equipment) throw new Error("Equip this item in Inventory to show it on your sprite.");
    if (sprite.picture) throw new Error("This picture is part of another piece. Choose the piece itself.");
    if (rules && !fitsRace(sprite, rules)) throw new Error("That piece belongs to another Race.");
    if (selected.has(sprite.component) || (allowed && !allowed.includes(sprite.component))) throw new Error("Choose one permitted option for each appearance category.");
    selected.add(sprite.component);
    return asset;
  }).sort((a, b) => spriteLayerDepth(a.sprite) - spriteLayerDepth(b.sprite));
  return [...ordered.filter(({ sprite }) => spriteLayerDepth(sprite) < 0), base, ...ordered.filter(({ sprite }) => spriteLayerDepth(sprite) > 0)]
    .flatMap(asset => withPictures(asset, artworks)).map(dyed);
}

/** A piece, followed by its other pictures. */
export function withPictures(asset: ResolvedSpriteArtwork, artworks: ReadonlyMap<string, ResolvedSpriteArtwork>) {
  return [asset, ...spritePictureReferences(asset.ref, asset.sprite).map(ref => {
    const picture = artworks.get(spriteReferenceKey(ref));
    if (picture?.sprite.kind !== "layer" || !picture.sprite.picture || spriteRegistration(picture.sprite, picture) !== spriteRegistration(asset.sprite, asset)) {
      throw new Error("Part of this piece is unavailable.");
    }
    return picture;
  })];
}

/** How much wider and higher the picture of a figure gets, so that a long weapon fits in it. The figure stays in the middle. */
export const spriteRoom = (layers: readonly Pick<ResolvedSpriteArtwork, "held">[]) => layers.some(layer => layer.held) ? 1.5 : 1;

/** Where something held is drawn in one pose, in parts of the figure's own frame: its corner, its size, and whether it is mirrored. */
export function heldPlace({ held, slicing }: Pick<ResolvedSpriteArtwork, "held" | "slicing">, body: Pick<ResolvedSpriteArtwork, "slicing" | "sprite">, frame: number, direction: SpriteDirection) {
  const hands = (shapes as unknown as Record<string, { hands: Record<"L" | "R", number[][][]> }>)[body.sprite.alignment].hands[held === "left" ? "L" : "R"];
  const { columns, framePixels } = body.slicing, [x, y] = hands[Math.floor(frame / columns)][frame % columns], size = slicing.framePixels / framePixels;
  return { x: x / framePixels - size / 2, y: y / framePixels - size / 2, size, flip: held === "left" && (direction === "south" || direction === "north") };
}

export function spriteFrame(layers: readonly ResolvedSpriteArtwork[], direction: SpriteDirection, motion: SpriteMotion, elapsedMs: number) {
  const at = ({ sprite }: Pick<ResolvedSpriteArtwork, "sprite">) => {
    const clip = spriteClip(sprite, direction, motion);
    return clip.frames[Math.floor(Math.max(0, elapsedMs) / clip.milliseconds) % clip.frames.length];
  };
  const body = layers.find(({ sprite }) => sprite.kind !== "layer");
  return spriteLayersForDirection(layers, direction).map(layer => {
    const { ref, sprite, slicing, frames, dye, site } = layer, frame = at(layer), pixels = slicing.framePixels;
    return { ref, sprite, dye, site, frame, x: (frame % slicing.columns) * pixels, y: Math.floor(frame / slicing.columns) * pixels, pixels, anchor: frames.find(candidate => candidate.index === frame)!.anchor,
      ...(layer.held && body ? { place: heldPlace(layer, body, at(body), direction) } : {}) };
  });
}
