import "server-only";

import { sql } from "drizzle-orm";
import { spriteBundledAsset } from "@/db/sprite-appearance-schema";
import { WorldError } from "@/features/worlds/world-errors";
import type { WorldConnection } from "@/features/worlds/world-access-service";
import { readSiteImage, siteArt, siteEditions, type SiteAsset } from "./site-figures";
import type { ResolvedSpriteArtwork, SpriteReference } from "./sprite-appearance";

// The figures, clothes and hair that come with the site, as collections of the artwork library. They are there on every site,
// whatever its database knows.
const byId = new Map(siteEditions.flatMap(edition => edition.assets.map(asset => [asset.id, { asset, edition }] as const)));
const collectionIds = siteEditions.map(edition => edition.collection.id);
export const bundledSpriteAssets = siteEditions.flatMap(edition => edition.assets);

export function reservedSpriteArtworkId(id: string) { return byId.has(id) || collectionIds.includes(id); }

export function bundledSpriteReference(asset: SiteAsset): SpriteReference {
  const { edition } = byId.get(asset.id)!;
  return { collectionId: edition.collection.id, collectionVersion: edition.collection.version, assetId: asset.id, assetVersion: asset.version };
}

export function bundledSpriteAsset(ref: SpriteReference) {
  const item = byId.get(ref.assetId);
  if (!item) return undefined;
  const { asset, edition } = item;
  if (ref.collectionId !== edition.collection.id || ref.collectionVersion !== edition.collection.version) return undefined;
  return asset.version === ref.assetVersion ? asset : undefined;
}

/** The same piece, the way a look uses it. */
export function bundledSprite(asset: SiteAsset): ResolvedSpriteArtwork {
  const { name, sprite, width, height, slicing, frames } = asset;
  return { ref: bundledSpriteReference(asset), name, sprite, width, height, slicing, frames, site: siteArt(asset.id) };
}

export const bundledSpriteImage = (asset: SiteAsset) => siteArt(asset.id)!.map;
export const bundledSpriteCollection = (asset: SiteAsset) => byId.get(asset.id)!.edition.collection;

/** A saved look can only point to artwork that the database knows, so a figure is made known when somebody saves it. */
export async function registerSiteFigures(tx: WorldConnection, refs: readonly SpriteReference[]) {
  const figures = refs.flatMap(ref => {
    const asset = bundledSpriteAsset(ref);
    return asset?.render ? [{ ...ref, version: ref.assetVersion, sha256: asset.render.sha256, bytes: asset.render.bytes }] : [];
  });
  if (figures.length) await tx.insert(spriteBundledAsset).values(figures).onConflictDoUpdate({ target: [spriteBundledAsset.assetId, spriteBundledAsset.version],
    set: { sha256: sql`excluded.sha256`, bytes: sql`excluded.bytes` } });
}

export async function readBundledSpriteImage(ref: SpriteReference) {
  const asset = bundledSpriteAsset(ref);
  if (!asset) throw new WorldError("This built-in sprite version is unavailable.", 404);
  return readSiteImage(bundledSpriteImage(asset));
}
