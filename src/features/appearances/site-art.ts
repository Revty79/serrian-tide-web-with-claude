import "server-only";

import creatures from "../../../data/art/creatures.json";
import forms from "../../../data/art/race-forms.json";
import items from "../../../data/art/items.json";
import races from "../../../data/art/races.json";
import { bundledSpriteReference } from "./bundled-sprite-artwork";
import { siteCreatureFigure, siteFormFigure, siteGearNames, siteHeldGear, siteRaceLooks, siteRaceNames, siteWornGear } from "./site-figures";
import type { RaceSpriteFoundation, ResolvedSpriteArtwork } from "./sprite-appearance";
import { faceOf } from "./sheet-figure";
import { spriteCategories } from "./sprite-artwork";

/** A picture that ships with the site, in public/art. A Race's one is a whole figure, so a small place shows its face only. */
export type SitePicture = { src: string; name: string; width: number; height: number; face?: number };
type LibraryRecord = { canonicalId: string; name: string; isSystemCanon: boolean; createdByUserId: string | null };

type Listed = Record<string, { name: string; portrait: number[] }>;

const picture = (folder: string, key: string, name: string, [width, height]: readonly number[] = [512, 512]): SitePicture => ({ src: `/art/${folder}/${key}.webp`, name, width, height });

/** Finds the site's own art of a record. An ID alone is never enough, because sites number their records differently.
 * The name has to match too, or be the name of a record that is official or came with the site. So nobody's own record
 * borrows a picture. */
function finder(names: readonly (readonly [key: string, name: string])[]) {
  const keys = new Map(names.map(([key, name]) => [name, key]));
  return ({ canonicalId, name, isSystemCanon, createdByUserId }: LibraryRecord) => {
    const key = keys.get(name);
    return key && (key === canonicalId || isSystemCanon || !createdByUserId) ? key : null;
  };
}

const itemKey = finder(Object.entries(items)), creatureKey = finder(Object.entries(creatures).map(([key, { name }]) => [key, name]));
const wornKey = finder(siteGearNames.worn), heldKey = finder(siteGearNames.held), raceKeys = new Map(siteRaceNames.map(([key, name]) => [name, key]));

export function siteItemPicture(record: LibraryRecord): SitePicture | null {
  const key = itemKey(record);
  return key ? picture("items", key, record.name) : null;
}

/** A Creature's portrait, and its figure for the map. */
export function siteCreature(record: LibraryRecord) {
  const key = creatureKey(record), figure = key ? siteCreatureFigure(key) : undefined;
  return key && figure ? { picture: picture("creatures", key, record.name, (creatures as Listed)[key].portrait), figure } : null;
}

/** The same for a Race's form. Its key is the same on every site, so it needs no name. */
export function siteForm(key: string) {
  const figure = siteFormFigure(key);
  return figure ? { picture: picture("forms", key, (forms as Listed)[key].name, (forms as Listed)[key].portrait), figure } : null;
}

/** The Race that one of the site's bodies was drawn for. A Race has no permanent ID, so its name decides: as an official Race,
 * as one that came with the site, or as the same number in the library that the pictures were drawn from. */
function raceKey({ id, name, isSystemCanon, createdByUserId, sourceSystem }: { id: number; name: string; isSystemCanon: boolean; createdByUserId: string | null; sourceSystem: string | null }) {
  const key = raceKeys.get(name);
  return key && (isSystemCanon || !createdByUserId || sourceSystem === "serrian-tide-race-sheet" || (races as Record<string, { id: number }>)[key].id === id) ? key : null;
}

/** How someone of this Race looks as long as nobody changed it: a man and a woman with their hair. */
export function siteRace(record: Parameters<typeof raceKey>[0]) {
  const key = raceKey(record);
  if (!key) return null;
  const looks = siteRaceLooks(key);
  return {
    picture: { ...picture("races", `${key}-m-look`, record.name, [460, 880]), face: faceOf(looks[0].body.sprite.alignment) },
    foundation: { version: 1, bodyFamily: looks[0].body.sprite.bodyFamily, optionalComponents: [...spriteCategories], forms: [],
      looks: looks.map(({ name, sex, body, parts, dyes }) => ({ name, sex, look: { kind: "modular", body: bundledSpriteReference(body), components: parts.map(bundledSpriteReference), ...(dyes ? { dyes } : {}) } })),
    } satisfies RaceSpriteFoundation as RaceSpriteFoundation,
  };
}

/** Everyone who can stand for a person of a Scene: a man and a woman of each Race, and the Creatures that are people. */
export const sitePeople = [
  ...siteRaceNames.flatMap(([key]) => siteRaceLooks(key).map(({ sex, body }) => ({ id: body.id, name: body.name, picture: { ...picture("races", `${key}-${sex}-look`, body.name, [460, 880]), face: faceOf(body.sprite.alignment) } as SitePicture }))),
  ...Object.entries(creatures).flatMap(([key, { name, family, portrait }]) => family === "humanoid" && name !== "Human" ? [{ id: siteCreatureFigure(key)!.id, name, picture: picture("creatures", key, name, portrait) }] : []),
].toSorted((a, b) => a.name.localeCompare(b.name));

/** Somebody to show clothes and gear on. */
export const siteModel = siteRace({ id: 0, name: "Human", isSystemCanon: true, createdByUserId: null, sourceSystem: null })!.foundation;

/** What a worn or held Item looks like on each of these body shapes. */
export function siteGear(record: LibraryRecord, alignments: readonly string[], { armor, hand }: { armor: boolean; hand?: "main-hand" | "off-hand" }): ResolvedSpriteArtwork[] {
  const onBody = wornKey(record), inHand = hand ? heldKey(record) : null;
  return alignments.flatMap(alignment => onBody ? siteWornGear(onBody, alignment, armor) : inHand ? siteHeldGear(inHand, alignment, hand!) ?? [] : []);
}
export const isHeldGear = (record: LibraryRecord) => !!heldKey(record) && !wornKey(record);
