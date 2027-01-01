import "server-only";

import creatures from "../../../data/art/creatures.json";
import forms from "../../../data/art/race-forms.json";
import items from "../../../data/art/items.json";
import { siteCreatureFigure, siteFormFigure } from "./site-figures";

/** A picture that ships with the site, in public/art. */
export type SitePicture = { src: string; name: string; width: number; height: number };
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
