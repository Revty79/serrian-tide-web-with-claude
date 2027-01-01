import { z } from "zod";
import { spriteDye, spriteDyeGroup } from "./sprite-dyes";

export const spriteDirections = ["south", "west", "east", "north"] as const;
export const allSpriteDirections = [...spriteDirections, "southwest", "southeast", "northwest", "northeast"] as const;
export const spriteMotions = ["idle", "move"] as const;
export const spriteLocomotion = ["walk", "slither", "primate", "crawl", "fly", "float", "quadruped", "none"] as const;
export const spriteMovementStandards = ["cardinal-v1", "eight-direction-v1"] as const;
/** What a figure can wear. A figure has one piece of each. */
export const spriteCategories = [
  "behind", "coloration", "markings", "eyes", "eyebrows", "tail", "wings", "ears", "hair", "facial-hair", "horns", "crest",
  "clothing", "legwear", "footwear", "gloves", "belt", "outerwear", "headwear", "armor", "accessory", "equipment",
] as const;
export const spriteEquipmentSlots = ["head", "torso", "clothes", "legs", "feet", "hands", "arms", "waist", "back", "accessory", "main-hand", "off-hand"] as const;
/** Everything drawn over the body, from the skin outward. Equipped gear is named by its slot. */
const spriteDepth: readonly (typeof spriteCategories[number] | `gear ${typeof spriteEquipmentSlots[number]}`)[] = [
  "coloration", "markings", "eyes", "eyebrows", "tail", "wings", "ears",
  "legwear", "gear legs", "footwear", "gear feet", "clothing", "gear clothes", "belt", "gear waist", "armor", "gear torso",
  "gear arms", "gloves", "gear hands", "gear accessory", "outerwear", "gear back",
  "facial-hair", "hair", "horns", "crest", "headwear", "gear head", "accessory", "equipment", "gear main-hand", "gear off-hand",
];
/** Pieces that something worn over them can hide. The choice itself is kept. */
export const hideableCategories = ["hair", "facial-hair", "crest", "ears", "clothing", "eyes", "eyebrows", "legwear", "footwear", "gloves", "belt", "outerwear", "headwear"] as const;
/** A Race that allows the first also allows the rest, so Races saved before these existed still work. */
const impliedCategories: Partial<Record<typeof spriteCategories[number], readonly (typeof spriteCategories[number])[]>> = {
  clothing: ["legwear", "footwear", "gloves", "belt", "outerwear", "headwear"], coloration: ["eyes"], hair: ["eyebrows"],
};
export function allowedCategories(chosen: readonly SpriteComponent[]): readonly SpriteComponent[] {
  const allowed = new Set([...chosen, ...chosen.flatMap(category => impliedCategories[category] ?? [])]);
  return spriteCategories.filter(category => allowed.has(category));
}
/** The categories a Race is asked about. The others follow from these. */
export const raceCategories = spriteCategories.filter(category => !Object.values(impliedCategories).some(list => list.includes(category)));
export function chooseCategory(chosen: readonly SpriteComponent[], category: SpriteComponent, allow: boolean): SpriteComponent[] {
  const others = chosen.filter(value => value !== category && !impliedCategories[category]?.includes(value));
  return allow ? [...others, category] : others;
}
export const categoryNames: Readonly<Record<SpriteComponent, string>> = {
  behind: "Behind the body", coloration: "Skin, fur or scales", markings: "Markings", eyes: "Eyes", eyebrows: "Eyebrows", tail: "Tail", wings: "Wings", ears: "Ears",
  hair: "Hair", "facial-hair": "Beard or moustache", horns: "Horns", crest: "Crest", clothing: "Tops, robes and dresses", legwear: "Trousers and skirts",
  footwear: "Boots and shoes", gloves: "Gloves", belt: "Belts", outerwear: "Cloaks and coats", headwear: "Hats and hoods", armor: "Armor, for looks", accessory: "Accessories", equipment: "Equipment",
};
export const spriteBodyFamily = z.string().min(1).max(48).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, "Use a stable body family name with letters, numbers and dashes.");
export const spriteDisplayName = z.string().trim().min(1).max(100).regex(/^[^\u0000-\u001f]*$/);
const clip = z.strictObject({
  direction: z.enum(allSpriteDirections),
  motion: z.enum(spriteMotions),
  frames: z.array(z.number().int().min(0).max(63)).min(1).max(16),
  milliseconds: z.number().int().min(80).max(5000),
});

const shared = {
  bodyFamily: spriteBodyFamily,
  alignment: spriteBodyFamily,
  locomotion: z.enum(spriteLocomotion),
  visualWidth: z.number().positive().max(16),
  visualHeight: z.number().positive().max(16),
  clips: z.array(clip).min(1).max(16),
  movementStandard: z.enum(spriteMovementStandards).optional(),
  palette: spriteDisplayName.optional(),
};

const layerPlacement = z.partialRecord(z.enum(allSpriteDirections), z.enum(["behind", "in-front"]));
const equipmentLayer = z.strictObject({
  slot: z.enum(spriteEquipmentSlots),
  state: z.enum(["equipped", "worn", "wielded"]),
  occludes: z.array(z.enum(hideableCategories)).max(hideableCategories.length).optional(),
});
const picture = z.strictObject({ id: z.uuid(), version: z.number().int().min(1).max(1000000) });
export const spritePictures = ["back", "short", "short-back"] as const;

export const spriteArtwork = z.discriminatedUnion("kind", [
  // A wardrobe body is a bare figure in plain underwear. Gear goes on it at the
  // depth of its slot. On every other body gear stays on top, as it always was.
  z.strictObject({ ...shared, kind: z.literal("body"), wardrobe: z.literal(true).optional(), dyeGroup: spriteDyeGroup.optional() }),
  z.strictObject({ ...shared, kind: z.literal("layer"), component: z.enum(spriteCategories), placement: layerPlacement.optional(), equipment: equipmentLayer.optional(),
    hiddenFacings: z.array(z.enum(allSpriteDirections)).max(7).optional(), dyeGroup: spriteDyeGroup.optional(),
    // One choice can need more pictures: the part behind the body, or shorter
    // hair for under a hat. They are pieces of the same collection.
    pictures: z.partialRecord(z.enum(spritePictures), picture).optional(), picture: z.enum(spritePictures).optional(),
    hides: z.array(z.enum(hideableCategories)).max(hideableCategories.length).optional(), shortHair: z.literal(true).optional(),
    /** The colour before anyone chooses one. Left out, it is the usual one of its group. */
    usualDye: spriteDye.optional() }),
  z.strictObject({ ...shared, kind: z.literal("complete"), creatureType: spriteDisplayName.optional() }),
]).superRefine((sprite, context) => {
  const clipKeys = new Set(sprite.clips.map(({ direction, motion }) => `${direction}:${motion}`));
  const add = (message: string) => context.addIssue({ code: "custom", message, path: ["clips"] });
  if (clipKeys.size !== sprite.clips.length) add("Give each direction and motion only one frame sequence.");
  if (!clipKeys.has("south:idle")) add("A sprite needs at least one south-facing idle frame.");
  if (sprite.clips.some(sequence => sequence.motion === "move" && (!clipKeys.has(`${sequence.direction}:idle`) || sprite.locomotion === "none"))) {
    add("A movement sequence needs an idle pose in the same direction and a locomotion type.");
  }
  if (sprite.movementStandard) {
    const expected = standardSpriteClips(sprite.movementStandard);
    const matches = expected.every(({ direction, motion, frames }) => {
      const actual = exactSpriteClip(sprite, direction, motion)?.frames;
      return actual?.length === frames.length && frames.every((frame, i) => actual[i] === frame);
    });
    if (!matches || expected.length !== sprite.clips.length) add("Use the standard idle and movement frames for each direction in the sheet.");
    if (sprite.locomotion === "none") add("Choose the movement style that fits this body.");
  }
  if (sprite.kind === "layer" && sprite.equipment && sprite.component !== "equipment") {
    context.addIssue({ code: "custom", message: "An equipped item needs the equipment component category.", path: ["component"] });
  }
  if (sprite.kind === "layer") {
    const { picture, pictures, hides, component } = sprite;
    if (hides && (sprite.equipment || picture || hides.includes(component as typeof hides[number]))) {
      context.addIssue({ code: "custom", message: "Only a worn piece can hide other pieces, and never its own category.", path: ["hides"] });
    }
    if (picture && (pictures || sprite.shortHair)) {
      context.addIssue({ code: "custom", message: "Describe an extra picture on the piece it belongs to.", path: ["picture"] });
    }
    if ((pictures?.short || pictures?.["short-back"] || picture?.startsWith("short")) && component !== "hair" || pictures?.["short-back"] && !pictures.short) {
      context.addIssue({ code: "custom", message: "Only hair has a shorter version, and its back needs a front.", path: ["pictures"] });
    }
  }
  if (sprite.kind === "layer" && sprite.hiddenFacings?.length) {
    const hidden = new Set(sprite.hiddenFacings);
    const visible = sprite.clips.filter(clip => !hidden.has(clip.direction));
    const blankFrames = new Set(sprite.clips.filter(clip => hidden.has(clip.direction)).flatMap(clip => clip.frames));
    if (hidden.size !== sprite.hiddenFacings.length || sprite.hiddenFacings.some(direction => !clipKeys.has(`${direction}:idle`) || sprite.placement?.[direction])
      || !visible.length || visible.some(clip => clip.frames.some(frame => blankFrames.has(frame)))) {
      context.addIssue({ code: "custom", message: "Hide only existing facings with their own blank frames, and leave at least one visible facing.", path: ["hiddenFacings"] });
    }
  }
});

export type SpriteArtwork = z.infer<typeof spriteArtwork>;
export type SpriteDirection = typeof allSpriteDirections[number];
export type SpriteMotion = typeof spriteMotions[number];
export type SpriteComponent = typeof spriteCategories[number];
export type SpriteMovementStandard = typeof spriteMovementStandards[number];

export const standardSpriteColumns = 6;

export function standardSpriteClips(standard: SpriteMovementStandard): SpriteArtwork["clips"] {
  const directions = standard === "cardinal-v1" ? spriteDirections : allSpriteDirections;
  return directions.flatMap((direction, row) => {
    const ready = row * standardSpriteColumns;
    return [
      { direction, motion: "idle", frames: [ready, ready + 5], milliseconds: 480 },
      { direction, motion: "move", frames: [ready, ready + 1, ready + 2, ready, ready + 3, ready + 4], milliseconds: 105 },
    ];
  });
}

export type SpriteSheetLayout = {
  width: number;
  height: number;
  slicing: { columns: number; rows: number; framePixels: number };
  frames: ReadonlyArray<{ index: number; anchor: [number, number] }>;
};

/** Component registration uses the normalized sheet, so master image sizes may differ. */
export function spriteRegistration(sprite: SpriteArtwork, sheet: SpriteSheetLayout) {
  const anchors = [...sheet.frames].sort((a, b) => a.index - b.index).map(frame => frame.anchor);
  const clips = [...sprite.clips].sort((a, b) => a.direction.localeCompare(b.direction) || a.motion.localeCompare(b.motion));
  return JSON.stringify([
    sprite.bodyFamily, sprite.alignment, sprite.locomotion, sprite.movementStandard, sprite.visualWidth, sprite.visualHeight,
    sheet.slicing.rows, sheet.slicing.columns, sheet.slicing.framePixels, anchors,
    clips.map(({ direction, motion, frames, milliseconds }) => [direction, motion, frames, milliseconds]),
  ]);
}

export function exactSpriteClip(sprite: SpriteArtwork, direction: SpriteDirection, motion: SpriteMotion) {
  return sprite.clips.find(clip => clip.direction === direction && clip.motion === motion);
}

const adjacentCardinal: Partial<Record<SpriteDirection, SpriteDirection>> = {
  southwest: "south", southeast: "south", northwest: "north", northeast: "north",
};

export function spriteClip(sprite: SpriteArtwork, direction: SpriteDirection, motion: SpriteMotion) {
  const face = adjacentCardinal[direction] ?? direction;
  return exactSpriteClip(sprite, direction, motion)
    ?? exactSpriteClip(sprite, direction, "idle")
    ?? exactSpriteClip(sprite, face, motion)
    ?? exactSpriteClip(sprite, face, "idle")
    ?? exactSpriteClip(sprite, "south", "idle")!;
}

export function spriteAnimationLabel(sprite: SpriteArtwork) {
  if (sprite.movementStandard === "eight-direction-v1") return "Eight-direction movement";
  if (sprite.movementStandard) return "Four-direction movement";
  return sprite.clips.length > 1 || sprite.clips[0].frames.length > 1 ? "Limited animation" : "Still image";
}

/** How far a layer is from the skin. The body is 0, and "behind" is below it. */
export function spriteLayerDepth(sprite: SpriteArtwork) {
  if (sprite.kind !== "layer") return 0;
  if (sprite.component === "behind") return -1;
  return 1 + spriteDepth.indexOf(sprite.equipment ? `gear ${sprite.equipment.slot}` : sprite.component);
}

/** The layers that can be seen from one side. What covers a piece hides it, and the choice itself is kept. */
export function visibleSpriteLayers<Layer extends { sprite: SpriteArtwork }>(layers: readonly Layer[], direction: SpriteDirection): Layer[] {
  const visible = layers.filter(({ sprite }) => sprite.kind !== "layer" || !sprite.hiddenFacings?.includes(spriteClip(sprite, direction, "idle").direction));
  const occluded = new Set<SpriteComponent>(visible.flatMap(({ sprite }) => sprite.kind === "layer" ? sprite.equipment?.occludes ?? [] : []));
  // From the outside in, because a robe that is covered itself hides nothing.
  for (const { sprite } of visible.toSorted((a, b) => spriteLayerDepth(b.sprite) - spriteLayerDepth(a.sprite))) {
    if (sprite.kind === "layer" && sprite.hides && !occluded.has(sprite.component)) sprite.hides.forEach(category => occluded.add(category));
  }
  const underHat = layers.some(({ sprite }) => sprite.kind === "layer" && sprite.picture === "short")
    && visible.some(({ sprite }) => sprite.kind === "layer" && sprite.shortHair && (sprite.equipment || !occluded.has(sprite.component)));
  return visible.filter(({ sprite }) => sprite.kind !== "layer" || (sprite.equipment || !occluded.has(sprite.component))
    && (sprite.component !== "hair" || !!sprite.picture?.startsWith("short") === underHat));
}

/** The layers to draw for one facing, from back to front. */
export function spriteLayersForDirection<Layer extends { sprite: SpriteArtwork }>(layers: readonly Layer[], direction: SpriteDirection): Layer[] {
  const backs: Layer[] = [];
  const behind: Layer[] = [];
  const normal: Layer[] = [];
  const foreground: Layer[] = [];
  for (const layer of visibleSpriteLayers(layers, direction)) {
    const { sprite } = layer;
    if (sprite.kind === "layer") {
      if (sprite.picture?.endsWith("back")) { backs.push(layer); continue; }
      const placement = sprite.placement?.[direction] ?? sprite.placement?.[adjacentCardinal[direction] ?? direction];
      if (placement === "behind") { behind.push(layer); continue; }
      if (placement === "in-front") { foreground.push(layer); continue; }
    }
    normal.push(layer);
  }
  if (layers.some(({ sprite }) => sprite.kind === "body" && sprite.wardrobe)) normal.sort((a, b) => spriteLayerDepth(a.sprite) - spriteLayerDepth(b.sprite));
  // Behind the body the outermost layer is the furthest away.
  backs.sort((a, b) => spriteLayerDepth(b.sprite) - spriteLayerDepth(a.sprite));
  return [...backs, ...behind, ...normal, ...foreground];
}
