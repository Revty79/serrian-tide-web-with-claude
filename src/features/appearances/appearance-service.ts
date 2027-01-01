import "server-only";

import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaign, campaignPlayer } from "@/db/campaign-schema";
import { race, raceForm } from "@/db/race-schema";
import { creature, creatureForm } from "@/db/creature-schema";
import { item } from "@/db/item-schema";
import { atlasPixelArtwork, worldPixelAssetUse, worldPixelMap } from "@/db/world-pixel-map-schema";
import { world } from "@/db/world-schema";
import { campaignCharacter, campaignCharacterProfile, campaignCreatureNpcProfile, campaignInventoryItem } from "@/db/realm-schema";
import { spriteAppearancePin, spriteAppearanceTarget, spriteAppearanceVersion } from "@/db/sprite-appearance-schema";
import { resolveManagedCharacterAccess } from "@/features/authorization/managed-character-capability";
import { canEditSharedLibraryRoot } from "@/features/authorization/shared-library-access";
import { catalogReadWhere } from "@/features/catalog-visibility/catalog-access";
import { parseCreatureNpcSnapshot } from "@/features/creatures/creature-npc-constructor-service";
import { stateSatisfiesEquipmentRequirement } from "@/features/items/equipment-state";
import { readEquippedVisualItemsInTransaction } from "@/features/items/equipment-state-service";
import { currentWorldUsageActor } from "@/features/worlds/world-usage-service";
import { WorldError } from "@/features/worlds/world-errors";
import { worldContentHash } from "@/features/worlds/world-continuity-codec";
import { collectionAccess, readPixelArtworkObject } from "@/features/worlds/artwork-library-service";
import { illustrationDimensions, packageAsset } from "@/features/map-rendering/artwork-package";
import { assetRightsId, assertSourceUse } from "@/features/worlds/source-rights-store";
import type { WorldConnection, WorldTransaction } from "@/features/worlds/world-access-service";
import { reviewedRaceFormFamilies, reviewedRaceScalePalette, reviewedRaceSpriteFoundation, type AppearanceTarget } from "./appearance-target";
import { resolveSpriteArtwork, resolveSpritePiece } from "./sprite-library-service";
import { bundledSpriteAsset, bundledSpriteReference, installedBundledSprites, registerSiteFigures } from "./bundled-sprite-artwork";
import { siteCreature, siteForm, siteItemPicture, type SitePicture } from "./site-art";
import type { SpriteDye } from "./sprite-dyes";
import { drawPoses, smallSpritePixels, spriteSheet } from "./sprite-render";
import { chosenDye, equipmentSpriteAppearance, fitsRace, illustrationOnly, raceSpriteFoundation, raceStartingSprite, resolveSpriteComposition, spriteAppearanceReferences, spriteAppearanceSet, spriteFrame, spriteReferenceKey, type EquipmentSpriteAppearance, type IllustrationOnly, type RaceSpriteFoundation, type SpriteAppearance, type SpriteAppearanceSet, type SpriteReference, type ResolvedSpriteArtwork } from "./sprite-appearance";
import { allowedCategories, spriteRegistration } from "./sprite-artwork";
import { visibleSpriteBounds } from "./sprite-visible-bounds";

function notAvailable(): never { throw new WorldError("This appearance is unavailable to your account.", 404); }

function targetColumn(kind: AppearanceTarget["kind"]) {
  switch (kind) {
    case "race": return spriteAppearanceTarget.raceId;
    case "creature": return spriteAppearanceTarget.creatureId;
    case "character": return spriteAppearanceTarget.characterId;
    case "item": return spriteAppearanceTarget.itemId;
  }
}

type TargetAccess = { canEdit: boolean; canPublish: boolean; isPlayerCharacter?: boolean; raceId?: number | null; creatureId?: number | null; size?: string; equipment?: boolean };

async function targetAccess(tx: WorldConnection, userId: string, subject: AppearanceTarget): Promise<TargetAccess> {
  const actor = await currentWorldUsageActor(tx, userId);
  if (subject.kind === "character") {
    const [row] = await tx.select({
      raceId: campaignCharacterProfile.raceId, isNpc: campaignCharacter.isNpc, archivedAt: campaignCharacter.archivedAt,
      playerUserId: campaignCharacter.playerUserId, campaignOwner: campaign.createdByUserId, membership: campaignPlayer.userId,
      creatureId: campaignCreatureNpcProfile.creatureId,
    }).from(campaignCharacter).innerJoin(campaign, eq(campaign.id, campaignCharacter.campaignId))
      .leftJoin(campaignCharacterProfile, eq(campaignCharacterProfile.characterId, campaignCharacter.id))
      .leftJoin(campaignPlayer, and(eq(campaignPlayer.campaignId, campaign.id), eq(campaignPlayer.userId, userId)))
      .leftJoin(campaignCreatureNpcProfile, eq(campaignCreatureNpcProfile.characterId, campaignCharacter.id))
      .where(eq(campaignCharacter.id, subject.id));
    if (!row) notAvailable();
    const manager = resolveManagedCharacterAccess({ actorUserId: userId, roles: actor.roles, campaignOwnerUserId: row.campaignOwner }).canManageRecord;
    const owner = !row.isNpc && !row.archivedAt && row.membership === userId && row.playerUserId === userId && actor.roles.includes("player");
    if (!manager && !owner) notAvailable();
    return { canEdit: !row.archivedAt && (owner || manager), canPublish: actor.roles.includes("admin"), isPlayerCharacter: !row.isNpc, raceId: row.raceId, creatureId: row.creatureId };
  }
  if (!actor.canCreate) notAvailable();
  const table = subject.kind === "race" ? race : subject.kind === "creature" ? creature : item;
  const [row] = await tx.select({ createdByUserId: table.createdByUserId, isSystemCanon: table.isSystemCanon, sourceSystem: table.sourceSystem, archivedAt: table.archivedAt, size: table.size })
    .from(table).where(and(eq(table.id, subject.id), catalogReadWhere(table, actor)));
  if (!row) notAvailable();
  // Appearance revisions are independent of the master record's protected rules.
  const canEdit = !row.archivedAt && (actor.roles.includes("admin") || canEditSharedLibraryRoot(actor, row));
  const equipment = subject.kind === "item" && !!(await tx.select({ id: item.id }).from(item).where(and(eq(item.id, subject.id), eq(item.catalogScope, "equipment")))).length;
  return { canEdit, canPublish:actor.roles.includes("admin"), size: row.size, equipment };
}

async function resolveIllustration(tx: WorldConnection, userId: string, subject: AppearanceTarget, ref: SpriteReference, purpose: "assign" | "view" | "retain") {
  if (purpose !== "retain") {
    const { collection, saved, canUse } = await collectionAccess(tx, userId, ref.collectionId, ref.collectionVersion, purpose === "assign", purpose === "assign");
    if (purpose === "assign" && (collection.archived || !canUse)) notAvailable();
    if (purpose === "assign" && (await tx.execute(sql`select 1 from atlas_asset where id=${ref.assetId} and archived`)).rows.length) notAvailable();
    if (!saved.manifest.assets.some(asset => asset.id === ref.assetId && asset.version === ref.assetVersion && asset.illustration === subject.kind)) notAvailable();
  }
  const [row] = await tx.select({ manifest: atlasPixelArtwork.manifest }).from(atlasPixelArtwork)
    .where(and(eq(atlasPixelArtwork.assetId, ref.assetId), eq(atlasPixelArtwork.version, ref.assetVersion)));
  const asset = packageAsset.safeParse(row?.manifest);
  if (!asset.success || asset.data.illustration !== subject.kind) throw new WorldError("Choose an image uploaded for this type of record.", 409);
  await assertSourceUse(tx, await assetRightsId(tx, ref.assetId, ref.assetVersion), purpose === "assign" ? ["display", "modify"] : ["display"]);
  return { ref, name: asset.data.name, ...illustrationDimensions(asset.data.width, asset.data.height) };
}

/** Each Creature's own illustration, or else the portrait that ships with the site. */
export async function creatureIllustrations(userId: string, ids: readonly number[]) {
  const actor = await currentWorldUsageActor(db, userId);
  if (!ids.length) return [];
  const records = await db.select({ target: creature.id, canonicalId: creature.canonicalId, name: creature.canonicalName, isSystemCanon: creature.isSystemCanon, createdByUserId: creature.createdByUserId, document: spriteAppearanceVersion.document })
    .from(creature).leftJoin(spriteAppearanceTarget, eq(spriteAppearanceTarget.creatureId, creature.id))
    .leftJoin(spriteAppearanceVersion, and(eq(spriteAppearanceVersion.targetId, spriteAppearanceTarget.id), eq(spriteAppearanceVersion.revision, spriteAppearanceTarget.revision)))
    .where(and(inArray(creature.id, ids), catalogReadWhere(creature, actor)));
  return ownOrStandard(userId, "creature", records.map(record => ({ id: record.target, ref: record.document?.illustration, picture: siteCreature(record)?.picture })));
}

/** The picture somebody chose for a record. Without one that this person may see, the site's own. */
async function ownOrStandard(userId: string, kind: "item" | "creature", records: readonly { id: number; ref?: SpriteReference | null; picture?: SitePicture | null }[]) {
  const images = await Promise.all(records.map(async ({ id, ref, picture }) => {
    const standard = picture ? { id, ref: null, ...picture } : null;
    if (!ref) return standard;
    try {
      return { id, src: null, ...await resolveIllustration(db, userId, { kind, id }, ref, "view") };
    } catch (error) {
      if (error instanceof WorldError && [404, 409].includes(error.status)) return standard;
      throw error;
    }
  }));
  await currentWorldUsageActor(db, userId);
  return images.filter(image => image !== null);
}

/** An Item's own picture, or else the one that ships with the site. Buying or carrying an item does not grant access to an
 * artist's private file. */
export async function itemIllustrations(userId: string, ids: readonly number[], campaignId?: number) {
  const actor = await currentWorldUsageActor(db,userId);
  if (!ids.length) return [];
  const access = campaignId ? (await db.select({ owner:campaign.createdByUserId, player:campaignPlayer.userId }).from(campaign)
    .leftJoin(campaignPlayer,and(eq(campaignPlayer.campaignId,campaign.id),eq(campaignPlayer.userId,userId))).where(eq(campaign.id,campaignId)))[0] : undefined;
  const campaignItems = access && (access.owner === userId || access.player === userId || actor.roles.includes("admin"))
    ? db.select({id:campaignInventoryItem.itemId}).from(campaignInventoryItem).where(eq(campaignInventoryItem.campaignId,campaignId!)) : null;
  const visibility = catalogReadWhere(item,actor);
  const records = await db.select({ target:item.id, canonicalId:item.canonicalId, name:item.name, isSystemCanon:item.isSystemCanon, createdByUserId:item.createdByUserId, document:spriteAppearanceVersion.document })
    .from(item).leftJoin(spriteAppearanceTarget,eq(spriteAppearanceTarget.itemId,item.id))
    .leftJoin(spriteAppearanceVersion,and(eq(spriteAppearanceVersion.targetId,spriteAppearanceTarget.id),eq(spriteAppearanceVersion.revision,spriteAppearanceTarget.revision)))
    .where(and(inArray(item.id,ids),
      visibility && campaignItems ? sql`(${visibility} or ${item.id} in (${campaignItems}))` : visibility));
  return ownOrStandard(userId,"item",records.map(record=>({ id:record.target, ref:record.document?.illustration, picture:siteItemPicture(record) })));
}

export async function visibleArtworkAssignments(userId:string,ref:SpriteReference) {
  await currentWorldUsageActor(db,userId);
  const { saved } = await collectionAccess(db,userId,ref.collectionId,ref.collectionVersion);
  if(!saved.manifest.assets.some(asset=>asset.id===ref.assetId&&asset.version===ref.assetVersion))notAvailable();
  const [entities,maps]=await Promise.all([
    db.select({raceId:race.id,raceName:race.name,creatureId:creature.id,creatureName:creature.canonicalName,
      itemId:item.id,itemName:item.name,characterId:campaignCharacter.id,characterName:campaignCharacter.name,npc:campaignCharacter.isNpc})
      .from(spriteAppearancePin).innerJoin(spriteAppearanceTarget,and(eq(spriteAppearanceTarget.id,spriteAppearancePin.targetId),eq(spriteAppearanceTarget.revision,spriteAppearancePin.revision)))
      .leftJoin(race,eq(race.id,spriteAppearanceTarget.raceId)).leftJoin(creature,eq(creature.id,spriteAppearanceTarget.creatureId))
      .leftJoin(item,eq(item.id,spriteAppearanceTarget.itemId)).leftJoin(campaignCharacter,eq(campaignCharacter.id,spriteAppearanceTarget.characterId))
      .where(and(eq(spriteAppearancePin.collectionId,ref.collectionId),eq(spriteAppearancePin.collectionVersion,ref.collectionVersion),
        eq(spriteAppearancePin.assetId,ref.assetId),eq(spriteAppearancePin.assetVersion,ref.assetVersion))).limit(32),
    db.select({name:worldPixelMap.name,id:worldPixelMap.id,worldId:worldPixelMap.worldId}).from(worldPixelAssetUse)
      .innerJoin(worldPixelMap,and(eq(worldPixelMap.id,worldPixelAssetUse.mapId),eq(worldPixelMap.revision,worldPixelAssetUse.revision)))
      .innerJoin(world,and(eq(world.id,worldPixelMap.worldId),eq(world.ownerId,userId)))
      .where(and(eq(worldPixelAssetUse.assetId,ref.assetId),eq(worldPixelAssetUse.assetVersion,ref.assetVersion),sql`${worldPixelMap.archivedAt} is null`)).limit(32),
  ]);
  const results=await Promise.all(entities.map(async row=>{
    const target:AppearanceTarget|null = row.raceId ? {kind:"race",id:row.raceId} : row.creatureId ? {kind:"creature",id:row.creatureId}
      : row.itemId ? {kind:"item",id:row.itemId} : row.characterId ? {kind:"character",id:row.characterId} : null;
    if(!target)return null;
    try{await targetAccess(db,userId,target);}catch(error){if(error instanceof WorldError&&error.status===404)return null;throw error;}
    return {kind:row.npc?"NPC":target.kind==="character"?"Character":target.kind==="race"?"Race":target.kind==="creature"?"Creature":"Item",
      name:row.raceName??row.creatureName??row.itemName??row.characterName??""};
  }));
  await collectionAccess(db,userId,ref.collectionId,ref.collectionVersion);
  return [...results.filter(entry=>entry!==null),...maps.map(map=>({name:map.name,kind:"Atlas map",
    href:`/worlds/${map.worldId}?tab=atlas&pixelMap=${map.id}`}))];
}

async function characterEquipmentArtwork(userId: string, characterId: number, base: ResolvedSpriteArtwork) {
  return db.transaction(tx => equippedLayers(tx, userId, characterId, base));
}

async function equippedLayers(tx: WorldTransaction, userId: string, characterId: number, base: ResolvedSpriteArtwork) {
  const active = await readEquippedVisualItemsInTransaction(tx, characterId);
  if (!active.length) return [];
  const stored = await tx.select({ itemId: spriteAppearanceTarget.itemId, document: spriteAppearanceVersion.document })
    .from(spriteAppearanceTarget).innerJoin(spriteAppearanceVersion, and(
      eq(spriteAppearanceVersion.targetId, spriteAppearanceTarget.id), eq(spriteAppearanceVersion.revision, spriteAppearanceTarget.revision),
    )).where(inArray(spriteAppearanceTarget.itemId, active.map(entry => entry.itemId)));
  const definitions = new Map(stored.map(row => [row.itemId, equipmentSpriteAppearance.safeParse(row.document).data?.variants ?? []]));
  const registration = spriteRegistration(base.sprite, base);
  const occupied = new Set<string>();
  const result: { itemId: number; name: string; artwork: ResolvedSpriteArtwork[] }[] = [];
  for (const { itemId, itemName, states } of active) {
    const visible: ResolvedSpriteArtwork[] = [];
    for (const ref of definitions.get(itemId) ?? []) {
      try {
        const [asset, ...pictures] = await resolveSpritePiece(tx, userId, ref, "retained-equipment");
        const equipment = asset.sprite.kind === "layer" ? asset.sprite.equipment : undefined;
        if (!equipment || occupied.has(equipment.slot) || !states.some(state => stateSatisfiesEquipmentRequirement(state, equipment.state))
          || spriteRegistration(asset.sprite, asset) !== registration) continue;
        occupied.add(equipment.slot);
        visible.push(...[asset, ...pictures].map(layer => ({ ...layer, dye: chosenDye(layer.sprite, undefined) })));
      } catch (error) {
        if (!(error instanceof WorldError) || ![404, 409].includes(error.status)) throw error;
      }
    }
    result.push({ itemId, name: itemName, artwork: visible });
  }
  return result;
}

// For live play the requesting account and personal sight have already been
// checked on this transaction. Resolve the subject under the owner's rights,
// including physical equipment. Never save a default by opening a map.
export async function liveAppearance(tx: WorldTransaction, owner: string, id: number) {
  const access = await targetAccess(tx, owner, { kind: "character", id });
  if (!access.isPlayerCharacter || !access.canEdit) notAvailable();
  return characterLook(tx, owner, id, access.raceId);
}

/** Someone in a fight who isn't a Player's Character, for the map. They look as somebody saved it for them, or else like
 * their Race or Creature. A Creature that only joined this fight has no Character, so it has no ID here. */
export async function castAppearance(tx: WorldTransaction, owner: string, { id, creatureId }: { id: number | null; creatureId: number | null }) {
  if (id) {
    const access = await targetAccess(tx, owner, { kind: "character", id });
    if (access.isPlayerCharacter || !access.canEdit) notAvailable();
    const look = await characterLook(tx, owner, id, access.raceId);
    if (look) return look;
  }
  const look = await creatureLook(tx, owner, creatureId);
  if (!look) return null;
  const layers = resolveSpriteComposition(look.primary, new Map(look.assets.map(asset => [spriteReferenceKey(asset.ref), asset])));
  await assertPlayUse(tx, layers);
  return { revision: 0, layers };
}

async function assertPlayUse(tx: WorldTransaction, layers: readonly ResolvedSpriteArtwork[]) {
  for (const { ref } of layers) {
    if (!bundledSpriteAsset(ref)) await assertSourceUse(tx, await assetRightsId(tx, ref.assetId, ref.assetVersion), ["display", "customer-access"]);
  }
}

async function characterLook(tx: WorldTransaction, owner: string, id: number, raceId: number | null | undefined) {
  const saved = await storedAppearance(tx, { kind: "character", id });
  const custom = saved?.document && "primary" in saved.document ? saved.document.primary : null;
  const foundation = custom ? undefined : await raceFoundation(tx, raceId);
  const primary = custom ?? raceStartingSprite(foundation);
  if (!primary) return null;
  const pins = custom && saved ? await tx.select().from(spriteAppearancePin).where(and(
    eq(spriteAppearancePin.targetId, saved.targetId), eq(spriteAppearancePin.revision, saved.revision),
  )) : [];
  const assets = new Map<string, ResolvedSpriteArtwork>();
  for (const ref of spriteAppearanceReferences(primary)) {
    const key = spriteReferenceKey(ref);
    if (custom && !pins.some(pin => spriteReferenceKey(pin) === key)) notAvailable();
    for (const asset of await resolveSpritePiece(tx, owner, ref, custom ? "saved-view" : "assign")) assets.set(spriteReferenceKey(asset.ref), asset);
  }
  const base = assets.get(spriteReferenceKey(primary.kind === "complete" ? primary.artwork : primary.body))!;
  const layers = resolveSpriteComposition(primary, assets, foundation ?? undefined);
  const equipped = await equippedLayers(tx, owner, id, base);
  layers.push(...equipped.flatMap(item => item.artwork));
  await assertPlayUse(tx, layers);
  return { revision: saved?.revision ?? 0, layers };
}

async function storedAppearance(tx: WorldConnection, subject: AppearanceTarget, revision?: number) {
  const [row] = await tx.select({ targetId: spriteAppearanceTarget.id, revision: spriteAppearanceVersion.revision, document: spriteAppearanceVersion.document })
    .from(spriteAppearanceTarget).innerJoin(spriteAppearanceVersion, and(eq(spriteAppearanceVersion.targetId, spriteAppearanceTarget.id),
      revision === undefined ? eq(spriteAppearanceVersion.revision, spriteAppearanceTarget.revision) : eq(spriteAppearanceVersion.revision, revision)))
    .where(eq(targetColumn(subject.kind), subject.id));
  return row;
}

async function raceFoundation(tx: WorldConnection, raceId: number | null | undefined): Promise<RaceSpriteFoundation | null> {
  if (!raceId) return null;
  const record = await storedAppearance(tx, { kind: "race", id: raceId });
  if (record?.document === null) return null;
  if (record?.document && "bodyFamily" in record.document) return raceSpriteFoundation.parse(record.document);
  const [identity] = await tx.select({ name: race.name, sourceSystem: race.sourceSystem, canon: race.isSystemCanon }).from(race).where(eq(race.id, raceId));
  if (!identity) return null;
  const suggestion = reviewedRaceSpriteFoundation(identity.name, identity.sourceSystem, identity.canon);
  if (!suggestion) return null;
  const installed = await installedBundledSprites(tx);
  const compatibleBodies = installed.filter(asset => asset.sprite.kind === "body" && asset.sprite.bodyFamily === suggestion.bodyFamily);
  const base = compatibleBodies.find(asset => asset.sprite.movementStandard) ?? compatibleBodies[0];
  const palette = reviewedRaceScalePalette(identity.name);
  const coloration = base && palette && installed.find(asset => asset.sprite.kind === "layer" && asset.sprite.component === "coloration"
    && asset.sprite.palette === palette && spriteRegistration(asset.sprite, asset) === spriteRegistration(base.sprite, base));
  const forms = await knownForms(tx, { kind: "race", id: raceId });
  return { ...suggestion, defaultBody: base ? bundledSpriteReference(base) : null, ...(coloration ? { defaultComponents: [bundledSpriteReference(coloration)] } : {}), forms: reviewedRaceFormFamilies(forms.map(form => form.key)) };
}

/** The Character reader already authorizes access to its exact saved or offered race. */
export async function readAuthorizedRaceSpriteFoundation(raceId: number) {
  return raceFoundation(db, raceId);
}

export async function readAuthorizedCharacterAppearance(characterId: number) {
  const record = await storedAppearance(db, { kind: "character", id: characterId });
  if (!record) return undefined;
  return { revision: record.revision, document: spriteAppearanceSet.nullable().parse(record.document) };
}

/** Called from the existing Character save transaction after locking its profile. */
export async function saveRaceStartingAppearance(tx: WorldTransaction, userId: string, characterId: number, raceId: number) {
  const subject = { kind: "character", id: characterId } as const;
  if (await storedAppearance(tx, subject)) return;
  const primary = raceStartingSprite(await raceFoundation(tx, raceId));
  if (!primary) return;
  try {
    await Promise.all(spriteAppearanceReferences(primary).map(ref => resolveSpriteArtwork(tx, userId, ref, "assign")));
  } catch (error) {
    if (error instanceof WorldError && [404, 409].includes(error.status)) return;
    throw error;
  }
  await saveAppearance(tx, userId, subject, 0, { version: 1, primary, forms: [] });
}

async function knownForms(tx: WorldConnection, subject: AppearanceTarget, raceId?: number | null) {
  if (subject.kind === "creature") return tx.select({ key: creatureForm.key, name: creatureForm.name }).from(creatureForm).where(eq(creatureForm.creatureId, subject.id));
  const origin = subject.kind === "race" ? subject.id : raceId;
  if (origin) return tx.select({ key: raceForm.key, name: raceForm.name }).from(raceForm).where(eq(raceForm.raceId, origin));
  if (subject.kind !== "character") return [];
  const [npc] = await tx.select({ snapshot: campaignCreatureNpcProfile.currentSnapshotJson, hpAdjustment: campaignCreatureNpcProfile.hpAdjustment })
    .from(campaignCreatureNpcProfile).where(eq(campaignCreatureNpcProfile.characterId, subject.id));
  if (!npc) return [];
  return parseCreatureNpcSnapshot(npc.snapshot, "Creature forms", npc.hpAdjustment).forms?.map(form => ({ key: form.key, name: form.name })) ?? [];
}

type Look = { primary: SpriteAppearance; assets: ResolvedSpriteArtwork[] };

async function siteCreatureOf(tx: WorldConnection, creatureId: number | null | undefined) {
  if (!creatureId) return null;
  const [record] = await tx.select({ canonicalId: creature.canonicalId, name: creature.canonicalName, isSystemCanon: creature.isSystemCanon, createdByUserId: creature.createdByUserId })
    .from(creature).where(eq(creature.id, creatureId));
  return record ? siteCreature(record) : null;
}

/** The figure that ships with the site. Everyone may see it, and nothing is saved. */
function standardLook(figure: Parameters<typeof bundledSpriteReference>[0]): Look {
  const ref = bundledSpriteReference(figure), { name, sprite, width, height, slicing, frames } = figure;
  return { primary: { kind: "complete", artwork: ref }, assets: [{ ref, name, sprite, width, height, slicing, frames }] };
}

/** How a Creature looks: as somebody saved it, or else the figure that ships with the site. */
async function creatureLook(tx: WorldConnection, userId: string, creatureId: number | null | undefined): Promise<Look | null> {
  if (!creatureId) return null;
  const parsed = spriteAppearanceSet.safeParse((await storedAppearance(tx, { kind: "creature", id: creatureId }))?.document);
  const primary = parsed.success ? parsed.data.primary : null;
  if (primary) {
    try {
      const assets = [];
      for (const ref of spriteAppearanceReferences(primary)) assets.push(...await resolveSpritePiece(tx, userId, ref, "assign"));
      return { primary, assets };
    } catch (error) {
      if (!(error instanceof WorldError) || ![404, 409].includes(error.status)) throw error;
    }
  }
  const standard = await siteCreatureOf(tx, creatureId);
  return standard && standardLook(standard.figure);
}

export async function readAppearance(userId: string, subject: AppearanceTarget) {
  const access = await targetAccess(db, userId, subject);
  const record = await storedAppearance(db, subject);
  const pins = record ? await db.select().from(spriteAppearancePin).where(and(eq(spriteAppearancePin.targetId, record.targetId), eq(spriteAppearancePin.revision, record.revision))) : [];
  const artRef = record?.document?.illustration;
  let illustration: Awaited<ReturnType<typeof resolveIllustration>> | null = null;
  if (artRef && pins.some(pin => spriteReferenceKey(pin) === spriteReferenceKey(artRef))) {
    try { illustration = await resolveIllustration(db, userId, subject, artRef, "view"); }
    catch (error) { if (!(error instanceof WorldError) || ![404,409].includes(error.status)) throw error; }
  }
  const artworks = await Promise.all(pins.filter(pin => !artRef || spriteReferenceKey(pin) !== spriteReferenceKey(artRef)).map(async ({ collectionId, collectionVersion, assetId, assetVersion }) => {
    try { return await resolveSpriteArtwork(db, userId, { collectionId, collectionVersion, assetId, assetVersion }, subject.kind === "item" ? "retained-equipment" : "saved-view"); }
    catch (error) {
      if (error instanceof WorldError && [404,409].includes(error.status)) return null;
      throw error;
    }
  }));
  const foundation = await raceFoundation(db, subject.kind === "race" ? subject.id : access.raceId);
  let defaultArtwork: ResolvedSpriteArtwork | null = null;
  if (foundation?.defaultBody) {
    try { defaultArtwork = await resolveSpriteArtwork(db, userId, foundation.defaultBody, "assign"); }
    catch (error) { if (!(error instanceof WorldError) || ![404,409].includes(error.status)) throw error; }
  }
  const primary = record?.document && "primary" in record.document ? record.document.primary : null;
  const base = primary ? artworks.find(asset => asset && spriteReferenceKey(asset.ref) === spriteReferenceKey(primary.kind === "modular" ? primary.body : primary.artwork)) : null;
  const equipped = subject.kind === "character" && base ? await characterEquipmentArtwork(userId, subject.id, base) : [];
  const known = await knownForms(db, subject, access.raceId);
  const forms = await Promise.all(known.map(async form => {
    const preference = foundation?.forms.find(option => option.formKey === form.key), standard = siteForm(form.key), picture = standard?.picture ?? null;
    if (preference?.defaultArtwork !== undefined) {
      let suggested: { ref: SpriteReference; name: string } | null = null;
      if (preference.defaultArtwork) {
        try {
          const asset = await resolveSpriteArtwork(db, userId, preference.defaultArtwork, "assign");
          suggested = { ref: asset.ref, name: asset.name };
        } catch (error) {
          if (!(error instanceof WorldError) || ![404, 409].includes(error.status)) throw error;
        }
      }
      return { ...form, suggested, picture };
    }
    const fits = standard && preference?.bodyFamily === standard.figure.sprite.bodyFamily;
    return { ...form, suggested: fits ? { ref: bundledSpriteReference(standard.figure), name: standard.figure.name } : null, picture };
  }));
  // A Creature starts with the figure and portrait that ship with the site, and an NPC made from it with the Creature's.
  const standard = await siteCreatureOf(db, subject.kind === "creature" ? subject.id : access.creatureId);
  const creatureDefault = subject.kind === "creature" ? standard && standardLook(standard.figure) : await creatureLook(db, userId, access.creatureId);
  await targetAccess(db, userId, subject);
  const document = record?.document;
  const authorizedDocument = !access.canEdit && document && "variants" in document
    ? { ...document, variants: document.variants.filter(ref => artworks.some(asset => asset && spriteReferenceKey(asset.ref) === spriteReferenceKey(ref))) }
    : document;
  return {
    canEdit: access.canEdit, canPublish: access.canPublish, revision: record?.revision ?? 0, document: authorizedDocument ?? null,
    isPlayerCharacter: access.isPlayerCharacter ?? false,
    foundation, defaultArtwork, creatureDefault, forms, illustration, picture: illustration ? null : standard?.picture ?? null, assets: artworks.filter(artwork => artwork !== null), equipped,
    mechanicalSize: access.size ?? null,
  };
}

/** Server actions may use this in their existing transaction, after authenticating the actor. */
export async function saveAppearance(tx: WorldTransaction, userId: string, subject: AppearanceTarget, revision: number, input: unknown) {
  await targetAccess(tx, userId, subject);
  if (subject.kind === "character") {
    await tx.select({ id: campaignCharacter.id }).from(campaignCharacter).where(eq(campaignCharacter.id, subject.id)).for("update");
    await tx.select({ id: campaignCharacterProfile.characterId }).from(campaignCharacterProfile).where(eq(campaignCharacterProfile.characterId, subject.id)).for("update");
  } else {
    const table = subject.kind === "race" ? race : subject.kind === "creature" ? creature : item;
    await tx.select({ id: table.id }).from(table).where(eq(table.id, subject.id)).for("update");
  }
  const access = await targetAccess(tx, userId, subject);
  if (!access.canEdit) throw new WorldError("You do not have permission to change this appearance.", 403);
  const previous = await storedAppearance(tx, subject);
  if ((previous?.revision ?? 0) !== revision) throw new WorldError("The appearance changed in another tab. Reload it before saving again.", 409);
  const priorPins = previous ? await tx.select().from(spriteAppearancePin).where(and(eq(spriteAppearancePin.targetId, previous.targetId), eq(spriteAppearancePin.revision, previous.revision))) : [];
  const retained = new Set(priorPins.map(spriteReferenceKey));
  const artwork = new Map<string, ResolvedSpriteArtwork>();
  async function pin(ref: SpriteReference) {
    const key = spriteReferenceKey(ref);
    if (artwork.has(key)) return;
    for (const asset of await resolveSpritePiece(tx, userId, ref, retained.has(key) ? "saved-view" : "assign")) artwork.set(spriteReferenceKey(asset.ref), asset);
  }
  const forms = new Set((await knownForms(tx, subject, access.raceId)).map(form => form.key));
  let document: SpriteAppearanceSet | RaceSpriteFoundation | EquipmentSpriteAppearance | IllustrationOnly | null = null;
  if (input !== null && subject.kind === "race") {
    const only = illustrationOnly.safeParse(input);
    const existing = previous?.document;
    if (only.success && (!existing || !("bodyFamily" in existing))) {
      document = only.data;
    } else {
      const foundation = raceSpriteFoundation.parse(only.success ? { ...existing, illustration: only.data.illustration } : input);
      if (foundation.forms.some(form => !forms.has(form.formKey))) throw new WorldError("Choose an existing form belonging to this race.", 409);
      if (foundation.defaultBody) {
        await pin(foundation.defaultBody);
        const body = artwork.get(spriteReferenceKey(foundation.defaultBody))!;
        if (body.sprite.kind !== "body" || !fitsRace(body.sprite, foundation)) throw new WorldError("Choose a default body from the selected body family.", 409);
        for (const ref of foundation.defaultComponents ?? []) await pin(ref);
        try {
          resolveSpriteComposition({ kind: "modular", body: foundation.defaultBody, components: foundation.defaultComponents ?? [] }, artwork, foundation);
        } catch (error) {
          throw new WorldError(error instanceof Error ? error.message : "The default appearance parts are incompatible.", 409);
        }
      }
      for (const form of foundation.forms) {
        if (!form.defaultArtwork) continue;
        await pin(form.defaultArtwork);
        const artworkForForm = artwork.get(spriteReferenceKey(form.defaultArtwork))!;
        if (artworkForForm.sprite.kind !== "complete" || artworkForForm.sprite.bodyFamily !== form.bodyFamily) {
          throw new WorldError("Choose a complete sprite that fits the selected form.", 409);
        }
      }
      for (const ref of foundation.library ?? []) {
        await pin(ref);
        const sprite = artwork.get(spriteReferenceKey(ref))!.sprite;
        if (sprite.kind === "complete" ? !foundation.forms.some(form => form.bodyFamily === sprite.bodyFamily)
          : !fitsRace(sprite, foundation) || sprite.kind === "layer" && (sprite.equipment || !allowedCategories(foundation.optionalComponents).includes(sprite.component))) {
          throw new WorldError("Choose artwork that fits one of this race's bodies or forms.",409);
        }
      }
      document = foundation;
    }
  } else if (input !== null && subject.kind === "item") {
    const equipment = equipmentSpriteAppearance.parse(input);
    if (equipment.variants.length && !access.equipment) throw new WorldError("This inventory item can have an image. Equipment artwork belongs on items that can be worn or wielded.", 409);
    const slots = new Set<string>();
    for (const ref of equipment.variants) {
      await pin(ref);
      const asset = artwork.get(spriteReferenceKey(ref))!;
      if (asset.sprite.kind !== "layer" || !asset.sprite.equipment || !asset.sprite.movementStandard) {
        throw new WorldError("Choose a registered equipment layer with complete movement.", 409);
      }
      const slot = `${spriteRegistration(asset.sprite, asset)}:${asset.sprite.equipment.slot}`;
      if (slots.has(slot)) throw new WorldError("Use one variant per body alignment and equipment slot.", 409);
      slots.add(slot);
    }
    document = equipment;
  } else if (input !== null) {
    const definition = spriteAppearanceSet.parse(input);
    const foundation = await raceFoundation(tx, access.raceId);
    const validate = async (appearance: NonNullable<SpriteAppearanceSet["primary"]>, family: RaceSpriteFoundation | null) => {
      for (const ref of spriteAppearanceReferences(appearance)) await pin(ref);
      try { resolveSpriteComposition(appearance, artwork, family ?? undefined); }
      catch (error) { throw new WorldError(error instanceof Error ? error.message : "This sprite combination is unavailable.", 409); }
    };
    if (definition.primary) {
      if (access.raceId && !foundation) throw new WorldError("This race has no reviewed body family. Ask its creator to set one up before assigning a primary sprite.", 409);
      await validate(definition.primary, foundation);
    }
    for (const form of definition.forms) {
      if (form.formKey && !forms.has(form.formKey)) throw new WorldError("Choose a form belonging to this record.", 409);
      const family = foundation?.forms.find(saved => saved.formKey === form.formKey)?.bodyFamily;
      await validate(form.artwork, family && foundation ? { ...foundation, bodyFamily: family, build: null } : null);
    }
    document = definition;
  }
  const priorIllustration = previous?.document?.illustration;
  if (priorIllustration && document?.illustration === undefined) {
    if (document) document = { ...document, illustration: priorIllustration };
    else if (subject.kind === "race") document = { version: 1, illustration: priorIllustration };
    else if (subject.kind === "item") document = { version: 1, variants: [], illustration: priorIllustration };
    else document = { version: 1, primary: null, forms: [], illustration: priorIllustration };
  }
  const ref = document?.illustration;
  const image = ref ? await resolveIllustration(tx, userId, subject, ref, retained.has(spriteReferenceKey(ref)) ? "retain" : "assign") : null;
  if ((previous || subject.kind !== "race") && worldContentHash(previous?.document ?? null) === worldContentHash(document)) return revision;
  if (!(await targetAccess(tx, userId, subject)).canEdit) notAvailable();
  const next = revision + 1, id = previous?.targetId ?? randomUUID();
  if (previous) await tx.update(spriteAppearanceTarget).set({ revision: next }).where(eq(spriteAppearanceTarget.id, id));
  else await tx.insert(spriteAppearanceTarget).values({ id, revision: next, [`${subject.kind}Id`]: subject.id });
  await tx.insert(spriteAppearanceVersion).values({ targetId: id, revision: next, authorId: userId, document });
  const references = [...artwork.values(), ...(image ? [image] : [])];
  await registerSiteFigures(tx, references.map(({ ref }) => ref));
  if (references.length) await tx.insert(spriteAppearancePin).values(references.map(({ ref }) => {
    const bundled = bundledSpriteAsset(ref);
    return { ...ref, targetId: id, revision: next, libraryAssetId: bundled ? null : ref.assetId, bundledAssetId: bundled ? ref.assetId : null };
  }));
  return next;
}

export async function readAppearanceImage(userId: string, subject: AppearanceTarget, revision: number, ref: SpriteReference, dye?: SpriteDye) {
  await targetAccess(db, userId, subject);
  const stored = await storedAppearance(db, subject, revision);
  if (!stored) notAvailable();
  const [pin] = await db.select({ targetId: spriteAppearancePin.targetId }).from(spriteAppearancePin).where(and(
    eq(spriteAppearancePin.targetId, stored.targetId), eq(spriteAppearancePin.revision, revision),
    eq(spriteAppearancePin.collectionId, ref.collectionId), eq(spriteAppearancePin.collectionVersion, ref.collectionVersion),
    eq(spriteAppearancePin.assetId, ref.assetId), eq(spriteAppearancePin.assetVersion, ref.assetVersion),
  ));
  if (!pin) notAvailable();
  if (stored.document?.illustration && spriteReferenceKey(stored.document.illustration) === spriteReferenceKey(ref)) {
    await resolveIllustration(db, userId, subject, ref, "view");
    const bytes = await readPixelArtworkObject(ref.assetId, ref.assetVersion);
    await targetAccess(db, userId, subject);
    await resolveIllustration(db, userId, subject, ref, "view");
    return bytes;
  }
  const purpose = subject.kind === "item" ? "retained-equipment" : "saved-view";
  const { sprite } = await resolveSpriteArtwork(db, userId, ref, purpose);
  const image = await spriteSheet(ref, sprite, dye);
  await targetAccess(db, userId, subject);
  await resolveSpriteArtwork(db, userId, ref, purpose);
  return image;
}

/** One standing pose of a figure, with its colours and equipped gear. Only lists also show the standard figure of a Creature. */
async function standingFigure(userId: string, subject: AppearanceTarget, use: "display" | "print") {
  const record = await readAppearance(userId, subject);
  const own = record.document && "primary" in record.document ? record.document.primary : null;
  const standard = use === "display" ? record.creatureDefault : null, primary = own ?? standard?.primary;
  if (!primary) return null;
  try {
    const layers = resolveSpriteComposition(primary, new Map((own ? record.assets : standard!.assets).map(asset => [spriteReferenceKey(asset.ref), asset])));
    const gear = record.equipped.flatMap(item => item.artwork);
    const worn = new Set(gear.map(asset => spriteReferenceKey(asset.ref)));
    const pose = spriteFrame([...layers, ...gear], "south", "idle", 0);
    const allowed = await Promise.all(pose.map(async ({ ref, sprite, dye }) => {
      const equipment = worn.has(spriteReferenceKey(ref));
      try {
        if (use === "print" && !bundledSpriteAsset(ref)) await assertSourceUse(db, await assetRightsId(db, ref.assetId, ref.assetVersion), ["print"]);
        if (equipment) await spriteSheet(ref, sprite, dye);
        return true;
      } catch (error) {
        // Gear that can't be shown is left off. The figure itself is needed.
        if (equipment && error instanceof WorldError && [404, 409, 503].includes(error.status)) return false;
        throw error;
      }
    }));
    const [{ pixels }] = pose;
    const size = use === "print" ? pixels : Math.min(pixels, smallSpritePixels);
    const image = await drawPoses([pose.filter((_, i) => allowed[i])], 1, size);
    await targetAccess(db, userId, subject);
    return { image, pixels: size };
  } catch (error) {
    if (!(error instanceof WorldError) || [404,409,503].includes(error.status)) return null;
    throw error;
  }
}

/** A small picture of a saved figure, for lists of Characters and Creatures. */
export async function readSmallFigure(userId: string, subject: AppearanceTarget) {
  return (await standingFigure(userId, subject, "display"))?.image ?? notAvailable();
}

/** The print renderer receives the figure alone, cut to its own size. */
export async function readPrintableSprite(userId: string, characterId: number) {
  const figure = await standingFigure(userId, { kind: "character", id: characterId }, "print");
  if (!figure) return null;
  const raw = await sharp(figure.image).ensureAlpha().raw().toBuffer();
  const bounds = visibleSpriteBounds(raw, figure.pixels, 1, [0]);
  if (!bounds) return null;
  const { left, top, right, bottom } = bounds;
  return sharp(figure.image).extract({ left, top, width: right - left, height: bottom - top }).png().toBuffer();
}
