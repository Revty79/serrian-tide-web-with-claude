import "server-only";

import items from "../../../data/art/items.json";

/** A picture that ships with the site, in public/art. */
export type SitePicture = { src: string; name: string; width: number; height: number };

const itemKeys = new Map(Object.entries(items).map(([key, name]) => [name, key]));

/** The site's own picture of a record. An ID alone is never enough, because
 * sites number their records differently. The name has to match too, or be the
 * name of a record that is official or came with the site. So nobody's own record borrows a picture. */
export function siteItemPicture({ canonicalId, name, isSystemCanon, createdByUserId }: { canonicalId: string; name: string; isSystemCanon: boolean; createdByUserId: string | null }): SitePicture | null {
  const key = itemKeys.get(name);
  return key && (key === canonicalId || isSystemCanon || !createdByUserId) ? { src: `/art/items/${key}.webp`, name, width: 512, height: 512 } : null;
}
