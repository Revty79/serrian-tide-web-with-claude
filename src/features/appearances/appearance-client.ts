"use client";

import { useEffect, useState } from "react";
import { artworkApi } from "@/features/worlds/artwork-client";
import type { ContextArtworkResult } from "@/features/worlds/context-artwork-upload";
import type { AppearanceTarget } from "./appearance-target";
import type { readAppearance } from "./appearance-service";
import { sitePictureUrl } from "./sheet-figure";
import { spriteReferenceKey, type ResolvedSpriteArtwork, type SpriteReference } from "./sprite-appearance";
import type { SpriteDye } from "./sprite-dyes";
import { libraryImage, type LibraryAsset } from "./sprite-library-chooser";

export type AppearanceResource = Awaited<ReturnType<typeof readAppearance>>;

export const appearanceUrl = ({ kind, id }: AppearanceTarget) => `/api/appearances?kind=${kind}&id=${id}`;
export function savedImage(subject: AppearanceTarget, revision: number, ref: SpriteReference, dye?: SpriteDye) {
  return `${appearanceUrl(subject)}&revision=${revision}&collection=${ref.collectionId}&collectionVersion=${ref.collectionVersion}&asset=${ref.assetId}&assetVersion=${ref.assetVersion}${dye ? `&dye=${encodeURIComponent(dye)}` : ""}`;
}

/** The address of a layer's sheet: the site's own picture, one that is kept with this look, or one from the library. */
export function layerImage({ site, ref, dye }: Pick<ResolvedSpriteArtwork, "site" | "ref" | "dye">, subject?: AppearanceTarget, resource?: AppearanceResource) {
  if (site) return sitePictureUrl(site.map, dye);
  return subject && resource?.assets.some(asset => spriteReferenceKey(asset.ref) === spriteReferenceKey(ref)) ? savedImage(subject, resource.revision, ref, dye) : libraryImage(ref, dye);
}

/** How somebody looks. It is read again when `version` changes, such as when they put something on. */
export function useAppearance(actorId: string, subject: AppearanceTarget, version?: string) {
  const [saved, setSaved] = useState<{ scope: string; resource: AppearanceResource }>();
  const url = appearanceUrl(subject), scope = `${actorId}:${url}`;
  useEffect(() => {
    let active = true;
    void artworkApi<AppearanceResource>(actorId, url).then(resource => { if (active) setSaved({ scope, resource }); }, () => { if (active) setSaved(undefined); });
    return () => { active = false; };
  }, [actorId, scope, url, version]);
  return saved?.scope === scope ? saved.resource : undefined;
}

export function importedSprite({ asset, ref }: ContextArtworkResult): LibraryAsset {
  if (!asset.sprite) throw Error("Choose sprite artwork for this appearance.");
  return { ...asset, sprite: asset.sprite, ref, canUse: true };
}
