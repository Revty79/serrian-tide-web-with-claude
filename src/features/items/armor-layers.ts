import { armorLocationDefinition } from "./armor-coverage";

/**
 * Armor layers are a game rule, separate from what a picture shows on top. Pieces may cover the same
 * part only on different layers, and then each one protects in full. A piece with a layer can be layered.
 * The three names are the owner's, confirmed on December 31, 2026. A library may use others.
 */
export const ARMOR_LAYERS = ["Padding", "Mail", "Plate"] as const;
export const ARMOR_LAYER_LIMIT = 80;

export type LayeredArmor = { ownershipKey: string; itemName: string; armorLayer: string; coveredLocationKeys: readonly string[] };

const cleanLayer = (layer: string) => layer.normalize("NFC").trim().replace(/\s+/g, " ");
const layerKey = (layer: string | undefined) => cleanLayer(layer ?? "").toLocaleLowerCase("en-US");
const locationKey = (key: string) => armorLocationDefinition(key)?.key ?? key;

/** The layer that a name already says, or nothing. */
export function suggestedArmorLayer(name: string): typeof ARMOR_LAYERS[number] | "" {
  if (/\b(gambeson|padded)\b/i.test(name)) return "Padding";
  if (/\b(chain|chainmail|mail)\b/i.test(name)) return "Mail";
  return /\b(breastplate|(full|half) plate|plate armor|steel)\b/i.test(name) ? "Plate" : "";
}

export function normalizeArmorLayer(value: string): string {
  const layer = cleanLayer(value);
  if (layer.length > ARMOR_LAYER_LIMIT) throw new Error(`An Armor Layer name can have ${ARMOR_LAYER_LIMIT} characters at most.`);
  return layer;
}

/** Whether these pieces, all over the same part, add up. A piece without a layer leaves that to the G.O.D. */
export function layersCombine(pieces: ReadonlyArray<Pick<LayeredArmor, "armorLayer">>): boolean {
  const layers = pieces.map(({ armorLayer }) => layerKey(armorLayer));
  return pieces.length < 2 || layers.every(Boolean) && new Set(layers).size === layers.length;
}

/** Another piece on the same named layer that covers one of the same parts. */
export function layerClash<T extends LayeredArmor>(piece: LayeredArmor, worn: readonly T[]): T | undefined {
  const layer = layerKey(piece.armorLayer), covered = new Set(piece.coveredLocationKeys.map(locationKey));
  return layer ? worn.find((other) => other.ownershipKey !== piece.ownershipKey && layerKey(other.armorLayer) === layer
    && other.coveredLocationKeys.some((key) => covered.has(locationKey(key)))) : undefined;
}
