import { z } from "zod";

type Dye = { name: string; tones: readonly [dark: string, middle: string, light: string] };
const dye = (name: string, ...tones: Dye["tones"]): Dye => ({ name, tones });

/** The colours a player can choose. Saved figures keep the key, so a key never
 * changes its meaning or disappears. The first of each group is the usual one. */
const palettes = {
  skin: {
    fair: dye("Fair", "#8a4f3d", "#e0a98a", "#fbe3d0"),
    porcelain: dye("Porcelain", "#9a6a62", "#efccbd", "#fff3ea"),
    peach: dye("Peach", "#8c4a30", "#e59f76", "#ffdcbb"),
    honey: dye("Honey", "#74401f", "#cc8a51", "#f4cb94"),
    olive: dye("Olive", "#5b4023", "#ad8453", "#e0c08c"),
    bronze: dye("Bronze", "#4f2714", "#a0633a", "#dba172"),
    umber: dye("Umber", "#351a10", "#744127", "#b47b54"),
    ebony: dye("Ebony", "#1c100d", "#48291f", "#84574a"),
    moss: dye("Moss", "#23351b", "#5f8344", "#a4c47c"),
    slate: dye("Slate", "#262d36", "#64707d", "#a9b5bf"),
    dusk: dye("Dusk", "#2a2142", "#655a90", "#aca3d0"),
    onyx: dye("Onyx scales", "#0e0f14", "#33363f", "#737885"),
    cobalt: dye("Cobalt scales", "#101f4d", "#2f5bb0", "#84aef0"),
    brass: dye("Brass scales", "#4a320c", "#a97a2c", "#e9c877"),
    gold: dye("Gold scales", "#6a4100", "#d9a01f", "#ffe58a"),
    gunmetal: dye("Gunmetal scales", "#1f2529", "#566067", "#9da9ae"),
    crimson: dye("Crimson scales", "#430b12", "#a32430", "#ec7d77"),
    silver: dye("Silver scales", "#454c57", "#9ca6b2", "#eef3f7"),
  },
  hair: {
    brown: dye("Brown", "#26150d", "#60391f", "#a87345"),
    black: dye("Black", "#08080c", "#25262e", "#666b7a"),
    chestnut: dye("Chestnut", "#33130a", "#7b3b1d", "#c57f4c"),
    auburn: dye("Auburn", "#380e08", "#8a2f18", "#d9714a"),
    copper: dye("Copper", "#5a1f06", "#c0571c", "#f8a861"),
    golden: dye("Golden", "#5e3b0d", "#c28d33", "#f6d584"),
    blond: dye("Blond", "#79602f", "#d9bd7b", "#fff0c4"),
    grey: dye("Grey", "#2f3237", "#7b8087", "#c5cacf"),
    white: dye("White", "#74798a", "#d3d7e0", "#ffffff"),
    midnight: dye("Midnight blue", "#0a1030", "#25387c", "#6f8bdc"),
    forest: dye("Forest green", "#0c2415", "#2b6340", "#7dba86"),
    plum: dye("Plum", "#270d2e", "#6b2d76", "#bd7cc6"),
    rose: dye("Rose", "#5c1b36", "#c45c83", "#f9b7cb"),
  },
  eyes: {
    brown: dye("Brown", "#231108", "#6d3f1c", "#c0854c"),
    hazel: dye("Hazel", "#2b2410", "#7d6c2d", "#c9b566"),
    amber: dye("Amber", "#4b2603", "#c57a14", "#ffcf5c"),
    green: dye("Green", "#0d2c18", "#2f8048", "#8fd694"),
    blue: dye("Blue", "#0d2547", "#2f73b8", "#9bd0f5"),
    grey: dye("Grey", "#262b31", "#707a85", "#c6ced5"),
    violet: dye("Violet", "#271047", "#7443b6", "#c8a1f0"),
    red: dye("Red", "#3d060a", "#b3202a", "#f98276"),
  },
  cloth: {
    linen: dye("Linen", "#6f5f48", "#cdbd9f", "#fbf4e2"),
    charcoal: dye("Charcoal", "#101217", "#3a3e47", "#7d838e"),
    grey: dye("Grey", "#33383f", "#7f868f", "#c9ced4"),
    crimson: dye("Crimson", "#3d0a12", "#9c1f2e", "#e27272"),
    rust: dye("Rust", "#421a0a", "#a34a22", "#e59a68"),
    saffron: dye("Saffron", "#5b3a05", "#c98e1d", "#f9d877"),
    forest: dye("Forest green", "#0e2414", "#2f6339", "#80b281"),
    teal: dye("Teal", "#062a2d", "#1a7176", "#72c2c1"),
    sky: dye("Sky blue", "#1c3a5c", "#4f8fc6", "#b2dcf5"),
    navy: dye("Navy", "#0a1230", "#26397a", "#7288cc"),
    plum: dye("Plum", "#260d2d", "#692e74", "#b97fc2"),
    rose: dye("Rose", "#571c33", "#bb5a7c", "#f3b3c5"),
    brown: dye("Brown", "#25160c", "#694526", "#b18757"),
  },
  leather: {
    brown: dye("Brown", "#24130a", "#6b3e20", "#b57d4b"),
    black: dye("Black", "#0b0b0d", "#2c2b2e", "#6f6d70"),
    tan: dye("Tan", "#4c2f14", "#a87642", "#e5bd87"),
    russet: dye("Russet", "#35100a", "#803222", "#c9785c"),
    grey: dye("Grey", "#25272b", "#62666c", "#a9aeb3"),
  },
  metal: {
    steel: dye("Steel", "#23292f", "#7a8791", "#e6eef2"),
    iron: dye("Iron", "#15171a", "#4c5157", "#a0a7ac"),
    silver: dye("Silver", "#474d5a", "#aab3bf", "#ffffff"),
    bronze: dye("Bronze", "#36200b", "#8f6128", "#dfb067"),
    copper: dye("Copper", "#431909", "#ad5728", "#f3a977"),
    gold: dye("Gold", "#5b3702", "#cc9521", "#ffe993"),
  },
} as const satisfies Record<string, Record<string, Dye>>;

export const spriteDyeGroup = z.enum(["skin", "hair", "eyes", "cloth", "leather", "metal"]);
export type SpriteDyeGroup = z.infer<typeof spriteDyeGroup>;
const named = new Set<string>(Object.values(palettes).flatMap(palette => Object.keys(palette)));
const anyColour = /^#[0-9a-f]{6}$/;
/** A colour from the list, or any other as #rrggbb. */
export const spriteDye = z.string().refine(key => named.has(key) || anyColour.test(key), "Choose a color.");
export type SpriteDye = z.infer<typeof spriteDye>;

const paletteOf = (group: SpriteDyeGroup): Readonly<Record<string, Dye>> => palettes[group];
export function dyesFor(group: SpriteDyeGroup) {
  return Object.entries(paletteOf(group)).map(([key, value]) => ({ key, ...value }));
}
/** The colour a piece has before anyone chooses one. */
export function usualDye(group: SpriteDyeGroup): SpriteDye { return Object.keys(paletteOf(group))[0]; }
export function hasDye(group: SpriteDyeGroup, key: string) { return anyColour.test(key) || Object.hasOwn(paletteOf(group), key); }
/** How a colour is shown on a button. */
export const dyeSwatch = (group: SpriteDyeGroup, key: string) => anyColour.test(key) ? key : paletteOf(group)[key]?.tones[1] ?? key;

const parts = (colour: string) => [1, 3, 5].map(at => parseInt(colour.slice(at, at + 2), 16));
const between = (from: readonly number[], to: readonly number[], along: number) => from.map((value, i) => value + (to[i] - value) * along);
/** The shades of one colour: what each grey becomes. A free colour gets its shadows and lights the way the art was drawn. */
function shades(group: SpriteDyeGroup, key: string): (readonly [grey: number, colour: readonly number[]])[] {
  if (!anyColour.test(key)) return paletteOf(group)[key].tones.map((tone, i) => [[0, 128, 255][i], parts(tone)]);
  const colour = parts(key), dark = [14, 9, 26], shadow = [40, 24, 72];
  return [[0, between(colour, dark, .95)], [26, between(colour, dark, .79)], [54, between(colour, shadow, .57)], [78, between(colour, shadow, .38)], [108, between(colour, shadow, .2)], [142, colour],
    [184, colour.map((value, i) => value + [22, 22, 19][i])], [226, colour.map((value, i) => value * .906 + [65, 65, 52][i])], [255, colour.map((value, i) => value * .8 + [95, 95, 80][i])]];
}

/** Recolours the exactly grey pixels, by how bright they are. Every other pixel
 * keeps its colour, so buckles, trim and the whites of eyes stay as drawn. */
export function dyePixels(rgba: Uint8Array, group: SpriteDyeGroup, key: string) {
  if (!hasDye(group, key)) throw new Error("Choose a color from the list.");
  const stops = shades(group, key);
  const ramp = Array.from({ length: 256 }, (_, grey) => {
    const next = Math.max(1, stops.findIndex(([at]) => at >= grey)), [[low, from], [high, to]] = [stops[next - 1], stops[next]];
    return between(from, to, (grey - low) / (high - low)).map(value => Math.min(255, Math.max(0, Math.round(value))));
  });
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3] || rgba[i] !== rgba[i + 1] || rgba[i] !== rgba[i + 2]) continue;
    rgba.set(ramp[rgba[i]], i);
  }
}
