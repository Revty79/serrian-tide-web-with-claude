import { z } from "zod";
import { raceBodyFamilies } from "./body-builds";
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

export const spriteAppearance = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("complete"), artwork: spriteReference }),
  z.strictObject({ kind: z.literal("modular"), body: spriteReference, components: z.array(spriteReference).max(spriteCategories.length),
    dyes: z.partialRecord(z.enum(["body", ...spriteCategories]), spriteDye).optional() }),
]);
export type SpriteAppearance = z.infer<typeof spriteAppearance>;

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
  defaultBody: spriteReference.nullable(),
  /** Whose bodies and clothes this Race shares. Left out, it follows the body
   * family. Null means this Race only wears what was drawn for its own bodies. */
  build: spriteBodyFamily.nullable().optional(),
  defaultComponents: z.array(spriteReference).max(spriteCategories.length).optional(),
  library: z.array(spriteReference).max(128).optional(),
  optionalComponents: z.array(z.enum(spriteCategories)).max(spriteCategories.length),
  forms: z.array(z.strictObject({
    formKey: z.string().min(1).max(120), bodyFamily: spriteBodyFamily, defaultArtwork: spriteReference.nullable().optional(),
  })).max(24),
}).superRefine((foundation, context) => {
  if (new Set(foundation.optionalComponents).size !== foundation.optionalComponents.length || new Set(foundation.forms.map(form => form.formKey)).size !== foundation.forms.length) {
    context.addIssue({ code: "custom", message: "List each appearance category and form only once." });
  }
  if (!foundation.defaultBody && foundation.defaultComponents?.length) {
    context.addIssue({ code: "custom", message: "Choose a body before choosing default appearance parts." });
  }
  if (foundation.library && new Set(foundation.library.map(spriteReferenceKey)).size !== foundation.library.length) {
    context.addIssue({ code: "custom", message: "Keep each artwork version once in the race library.", path: ["library"] });
  }
});
export type RaceSpriteFoundation = z.infer<typeof raceSpriteFoundation>;

export function raceStartingSprite(foundation: RaceSpriteFoundation | null | undefined): SpriteAppearance | null {
  if (!foundation?.defaultBody) return null;
  return { kind: "modular", body: foundation.defaultBody, components: foundation.defaultComponents ?? [] };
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

export type ResolvedSpriteArtwork = SpriteSheetLayout & {
  ref: SpriteReference;
  name: string;
  sprite: SpriteArtwork;
  dye?: SpriteDye;
};

export type AppearanceRules = Pick<RaceSpriteFoundation, "bodyFamily" | "build" | "optionalComponents">;

/** Whether a Race can wear this body or piece at all. */
export function fitsRace(sprite: SpriteArtwork, rules: Pick<AppearanceRules, "bodyFamily" | "build">) {
  return raceBodyFamilies(rules).includes(sprite.bodyFamily) && (sprite.kind !== "layer" || !sprite.onlyFor || sprite.onlyFor.includes(rules.bodyFamily));
}

type Dyes = Extract<SpriteAppearance, { kind: "modular" }>["dyes"];
/** Skin follows the body, and eyebrows and beard follow the hair, until the
 * player gives them a colour of their own. */
export function chosenDye(sprite: SpriteArtwork, dyes: Dyes): SpriteDye | undefined {
  if (sprite.kind === "complete" || !sprite.dyeGroup) return undefined;
  const group = sprite.dyeGroup;
  const own = dyes?.[sprite.kind === "body" ? "body" : sprite.component];
  const shared = group === "skin" ? dyes?.body : group === "hair" ? dyes?.hair : undefined;
  return own ?? (shared && hasDye(group, shared) ? shared : usualDye(group));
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
    if (!layers.some(({ sprite }) => takesDye(sprite, place, key))) throw new Error("Choose a colour that this piece can take.");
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

export function spriteFrame(layers: readonly ResolvedSpriteArtwork[], direction: SpriteDirection, motion: SpriteMotion, elapsedMs: number) {
  return spriteLayersForDirection(layers, direction).map(({ ref, sprite, slicing, frames, dye }) => {
    const clip = spriteClip(sprite, direction, motion);
    const frame = clip.frames[Math.floor(Math.max(0, elapsedMs) / clip.milliseconds) % clip.frames.length];
    const pixels = slicing.framePixels;
    return { ref, sprite, dye, frame, x: (frame % slicing.columns) * pixels, y: Math.floor(frame / slicing.columns) * pixels, pixels, anchor: frames.find(candidate => candidate.index === frame)!.anchor };
  });
}
