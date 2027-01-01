import "server-only";

import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaign, campaignPlayer } from "@/db/campaign-schema";
import { race, raceForm } from "@/db/race-schema";
import { creature, creatureForm } from "@/db/creature-schema";
import { characterActiveForm, formTransitionEvent } from "@/db/form-runtime-schema";
import { armorProfile, item } from "@/db/item-schema";
import { atlasPixelArtwork, worldPixelAssetUse, worldPixelMap } from "@/db/world-pixel-map-schema";
import { world } from "@/db/world-schema";
import { campaignCharacter, campaignCharacterProfile, campaignCreatureNpcProfile, campaignInventoryItem } from "@/db/realm-schema";
import { spriteAppearancePin, spriteAppearanceTarget, spriteAppearanceVersion } from "@/db/sprite-appearance-schema";
import { resolveManagedCharacterAccess } from "@/features/authorization/managed-character-capability";
import { canEditSharedLibraryRoot } from "@/features/authorization/shared-library-access";
import { catalogReadWhere } from "@/features/catalog-visibility/catalog-access";
import { parseCreatureNpcSnapshot } from "@/features/creatures/creature-npc-constructor-service";
import { suggestedArmorLayer } from "@/features/items/armor-layers";
import { stateSatisfiesEquipmentRequirement } from "@/features/items/equipment-state";
import { readEquippedVisualItemsInTransaction } from "@/features/items/equipment-state-service";
import { currentWorldUsageActor } from "@/features/worlds/world-usage-service";
import { WorldError } from "@/features/worlds/world-errors";
import { worldContentHash } from "@/features/worlds/world-continuity-codec";
import { collectionAccess, readPixelArtworkObject } from "@/features/worlds/artwork-library-service";
import { illustrationDimensions, packageAsset } from "@/features/map-rendering/artwork-package";
import { assetRightsId, assertSourceUse } from "@/features/worlds/source-rights-store";
import type { WorldConnection, WorldTransaction } from "@/features/worlds/world-access-service";
import { reviewedRaceFormFamilies, type AppearanceTarget } from "./appearance-target";
import { resolveSpriteArtwork, resolveSpritePiece } from "./sprite-library-service";
import { bundledSprite, bundledSpriteAsset, bundledSpriteReference, registerSiteFigures } from "./bundled-sprite-artwork";
import { gearOn, presentLook } from "./present-look";
import { sheetFigure } from "./sheet-figure";
import { isHeldGear, siteCreature, siteForm, siteGear, siteItemPicture, siteModel, siteRace, type SitePicture } from "./site-art";
import { sitePiece } from "./site-figures";
import type { SpriteDye } from "./sprite-dyes";
import { drawPoses, drawSheetFigure, smallSpritePixels, spriteSheet } from "./sprite-render";
import { chosenDye, equipmentSpriteAppearance, fitsBody, fitsRace, illustrationOnly, raceSpriteFoundation, raceStartingLook, resolveSpriteComposition, spriteAppearanceReferences, spriteAppearanceSet, spriteFrame, spritePictureReferences, spriteReferenceKey, spriteRoom, type EquipmentSpriteAppearance, type IllustrationOnly, type RaceSpriteFoundation, type SpriteAppearance, type SpriteAppearanceSet, type SpriteReference, type ResolvedSpriteArtwork } from "./sprite-appearance";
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

type TargetAccess = { canEdit: boolean; canPublish: boolean; isPlayerCharacter?: boolean; raceId?: number | null; sex?: string; creatureId?: number | null; size?: string; equipment?: boolean };

async function targetAccess(tx: WorldConnection, userId: string, subject: AppearanceTarget): Promise<TargetAccess> {
  const actor = await currentWorldUsageActor(tx, userId);
  if (subject.kind === "character") {
    const [row] = await tx.select({
      raceId: campaignCharacterProfile.raceId, sex: campaignCharacterProfile.sex, isNpc: campaignCharacter.isNpc, archivedAt: campaignCharacter.archivedAt,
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
    return { canEdit: !row.archivedAt && (owner || manager), canPublish: actor.roles.includes("admin"), isPlayerCharacter: !row.isNpc, raceId: row.raceId, sex: row.sex ?? "", creatureId: row.creatureId };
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

/** Each Race's own illustration, or else the figure that ships with the site. */
export async function raceIllustrations(userId: string, ids: readonly number[]) {
  const actor = await currentWorldUsageActor(db, userId);
  if (!ids.length) return [];
  const records = await db.select({ id: race.id, name: race.name, isSystemCanon: race.isSystemCanon, createdByUserId: race.createdByUserId, sourceSystem: race.sourceSystem, document: spriteAppearanceVersion.document })
    .from(race).leftJoin(spriteAppearanceTarget, eq(spriteAppearanceTarget.raceId, race.id))
    .leftJoin(spriteAppearanceVersion, and(eq(spriteAppearanceVersion.targetId, spriteAppearanceTarget.id), eq(spriteAppearanceVersion.revision, spriteAppearanceTarget.revision)))
    .where(and(inArray(race.id, ids), catalogReadWhere(race, actor)));
  return ownOrStandard(userId, "race", records.map(record => ({ id: record.id, ref: record.document?.illustration, picture: siteRace(record)?.picture })));
}

/** The picture somebody chose for a record. Without one that this person may see, the site's own. */
async function ownOrStandard(userId: string, kind: "item" | "creature" | "race", records: readonly { id: number; ref?: SpriteReference | null; picture?: SitePicture | null }[]) {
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

/** What somebody wears and holds, on each of these bodies. An item can have several pictures: one for each body it fits, and
 * its parts behind and in front of the body. */
async function equippedLayers(tx: WorldTransaction, userId: string, characterId: number, bodies: readonly ResolvedSpriteArtwork[]) {
  const active = await readEquippedVisualItemsInTransaction(tx, characterId);
  if (!active.length || !bodies.length) return [];
  const records = new Map((await tx.select({ id: item.id, canonicalId: item.canonicalId, name: item.name, isSystemCanon: item.isSystemCanon, createdByUserId: item.createdByUserId, layer: armorProfile.armorLayer, document: spriteAppearanceVersion.document })
    .from(item).leftJoin(armorProfile, eq(armorProfile.itemId, item.id)).leftJoin(spriteAppearanceTarget, eq(spriteAppearanceTarget.itemId, item.id))
    .leftJoin(spriteAppearanceVersion, and(eq(spriteAppearanceVersion.targetId, spriteAppearanceTarget.id), eq(spriteAppearanceVersion.revision, spriteAppearanceTarget.revision)))
    .where(inArray(item.id, active.map(entry => entry.itemId)))).map(record => [record.id, record]));
  // Armor goes over clothes, and plate over mail over padding. What is ready in the hand comes before what is only equipped.
  const outward = (itemId: number) => { const layer = records.get(itemId)?.layer; return layer === undefined || layer === null ? 0 : ["padding", "mail"].indexOf((layer || suggestedArmorLayer(records.get(itemId)!.name)).toLowerCase()) + 1 || 3; };
  const ordered = active.toSorted((a, b) => outward(a.itemId) - outward(b.itemId) || Number(b.states.includes("wielded")) - Number(a.states.includes("wielded")));
  const occupied = new Set<string>(), hands: ("main-hand" | "off-hand")[] = ["main-hand", "off-hand"];
  const alignments = [...new Set(bodies.filter(body => body.site && body.sprite.kind === "body").map(body => body.sprite.alignment))];
  const result: { itemId: number; name: string; artwork: ResolvedSpriteArtwork[] }[] = [];
  for (const { itemId, itemName, states } of ordered) {
    const record = records.get(itemId), artwork: ResolvedSpriteArtwork[] = [];
    for (const ref of equipmentSpriteAppearance.safeParse(record?.document).data?.variants ?? []) {
      try {
        const [asset, ...pictures] = await resolveSpritePiece(tx, userId, ref, "retained-equipment");
        const equipment = asset.sprite.kind === "layer" ? asset.sprite.equipment : undefined, place = `${equipment?.slot} ${spriteRegistration(asset.sprite, asset)}`;
        if (!equipment || occupied.has(place) || !states.some(state => stateSatisfiesEquipmentRequirement(state, equipment.state)) || !bodies.some(body => fitsBody(asset, body))) continue;
        occupied.add(place);
        artwork.push(...[asset, ...pictures].map(layer => ({ ...layer, dye: chosenDye(layer.sprite, undefined) })));
      } catch (error) {
        if (!(error instanceof WorldError) || ![404, 409].includes(error.status)) throw error;
      }
    }
    // An uploaded picture comes before the one that ships with the site, for the bodies it fits.
    const missing = alignments.filter(alignment => !artwork.some(({ sprite }) => sprite.alignment === alignment));
    if (record && missing.length) artwork.push(...siteGear(record, missing, { armor: record.layer !== null, hand: isHeldGear(record) ? hands.shift() : undefined }));
    result.push({ itemId, name: itemName, artwork });
  }
  return result;
}

// For live play the requesting account and personal sight have already been
// checked on this transaction. Resolve the subject under the owner's rights,
// including physical equipment. Never save a default by opening a map.
export async function liveAppearance(tx: WorldTransaction, owner: string, id: number) {
  const access = await targetAccess(tx, owner, { kind: "character", id });
  if (!access.isPlayerCharacter || !access.canEdit) notAvailable();
  return characterLook(tx, owner, id, access);
}

/** Someone in a fight who isn't a Player's Character, for the map. They look as somebody saved it for them, or else like
 * their Race or Creature. A Creature that only joined this fight has no Character, so it has no ID here. */
export async function castAppearance(tx: WorldTransaction, owner: string, { id, creatureId }: { id: number | null; creatureId: number | null }) {
  if (id) {
    const access = await targetAccess(tx, owner, { kind: "character", id });
    if (access.isPlayerCharacter || !access.canEdit) notAvailable();
    return characterLook(tx, owner, id, { ...access, creatureId });
  }
  const look = await creatureLook(tx, owner, creatureId);
  return look && playable(tx, 0, composed(look));
}

const composed = ({ primary, assets }: Look) => resolveSpriteComposition(primary, new Map(assets.map(asset => [spriteReferenceKey(asset.ref), asset])));

async function playable(tx: WorldTransaction, revision: number, layers: ResolvedSpriteArtwork[]) {
  for (const { ref, site } of layers) {
    if (!site) await assertSourceUse(tx, await assetRightsId(tx, ref.assetId, ref.assetVersion), ["display", "customer-access"]);
  }
  return { revision, layers };
}

/** The form somebody is in right now. */
async function activeFormOf(tx: WorldConnection, characterId: number) {
  const [row] = await tx.select({ key: formTransitionEvent.formKey }).from(characterActiveForm).innerJoin(formTransitionEvent, eq(formTransitionEvent.id, characterActiveForm.entryEventId)).where(eq(characterActiveForm.characterId, characterId));
  return row?.key ?? null;
}

async function characterLook(tx: WorldTransaction, owner: string, id: number, access: Pick<TargetAccess, "raceId" | "sex" | "creatureId">) {
  const saved = await storedAppearance(tx, { kind: "character", id }), revision = saved?.revision ?? 0;
  const document = saved?.document && "primary" in saved.document ? saved.document : null;
  const pins = saved ? await tx.select().from(spriteAppearancePin).where(and(eq(spriteAppearancePin.targetId, saved.targetId), eq(spriteAppearancePin.revision, saved.revision))) : [];
  const foundation = await raceFoundation(tx, access.raceId);
  const own = (look: SpriteAppearance | null | undefined) => look ? lookOf(tx, owner, look, "saved-view", pins) : null;
  // In another form somebody looks like that form. What they wear and hold belongs to their usual body.
  const form = await activeFormOf(tx, id);
  const inForm = form && (await own(document?.forms.find(({ formKey }) => formKey === form)?.artwork) ?? await formLook(tx, owner, foundation, form));
  if (inForm) return playable(tx, revision, composed(inForm));
  const look = await own(document?.primary) ?? await creatureLook(tx, owner, access.creatureId) ?? await startingLook(tx, owner, foundation, access.sex);
  if (!look) return null;
  const layers = composed(look), body = layers.find(({ sprite }) => sprite.kind !== "layer")!;
  return playable(tx, revision, [...layers, ...gearOn(body, await equippedLayers(tx, owner, id, [body]))]);
}

async function storedAppearance(tx: WorldConnection, subject: AppearanceTarget, revision?: number) {
  const [row] = await tx.select({ targetId: spriteAppearanceTarget.id, revision: spriteAppearanceVersion.revision, document: spriteAppearanceVersion.document })
    .from(spriteAppearanceTarget).innerJoin(spriteAppearanceVersion, and(eq(spriteAppearanceVersion.targetId, spriteAppearanceTarget.id),
      revision === undefined ? eq(spriteAppearanceVersion.revision, spriteAppearanceTarget.revision) : eq(spriteAppearanceVersion.revision, revision)))
    .where(eq(targetColumn(subject.kind), subject.id));
  return row && { ...row, ...await currentDocument(tx, row.targetId, row.revision, row.document) };
}

/** A saved look without the artwork that once came with the site and is gone, so the site's new pictures take its place. What
 * somebody uploaded always stays. A Race from that time had one starting look, without a name. `lost` says that nothing of
 * its starting looks is left. */
async function currentDocument<T extends object | null>(tx: WorldConnection, targetId: string, revision: number, document: T): Promise<{ document: T; lost?: boolean }> {
  if (!document) return { document };
  const pins = await tx.select().from(spriteAppearancePin).where(and(eq(spriteAppearancePin.targetId, targetId), eq(spriteAppearancePin.revision, revision), isNotNull(spriteAppearancePin.bundledAssetId)));
  const gone = new Set(pins.filter(pin => !bundledSpriteAsset(pin)).map(spriteReferenceKey)), here = (ref: SpriteReference) => !gone.has(spriteReferenceKey(ref));
  const look = <L extends SpriteAppearance>(saved: L): L | null => saved.kind === "complete" ? here(saved.artwork) ? saved : null : here(saved.body) ? { ...saved, components: saved.components.filter(here) } : null;
  let saved: object = document;
  if ("defaultBody" in saved || "build" in saved) {
    const { defaultBody, defaultComponents, ...rest } = saved as { defaultBody?: SpriteReference | null; defaultComponents?: SpriteReference[]; build?: unknown };
    saved = { looks: defaultBody ? [{ name: "Starting look", look: { kind: "modular", body: defaultBody, components: defaultComponents ?? [] } }] : [], ...rest };
    delete (saved as { build?: unknown }).build;
  }
  if (gone.size) {
    if ("primary" in saved) { const set = saved as SpriteAppearanceSet; saved = { ...set, primary: set.primary && look(set.primary), forms: set.forms.flatMap(form => { const artwork = look(form.artwork); return artwork ? [{ ...form, artwork }] : []; }) }; }
    else if ("variants" in saved) { const set = saved as EquipmentSpriteAppearance; saved = { ...set, variants: set.variants.filter(here) }; }
    else if ("looks" in saved) {
      const set = saved as RaceSpriteFoundation;
      saved = { ...set, looks: set.looks.flatMap(entry => { const own = look(entry.look); return own ? [{ ...entry, look: own }] : []; }), ...(set.library ? { library: set.library.filter(here) } : {}),
        forms: set.forms.map(({ defaultArtwork, ...form }) => defaultArtwork && !here(defaultArtwork) ? form : { ...form, ...(defaultArtwork === undefined ? {} : { defaultArtwork }) }) };
    }
  }
  return { document: saved as T, lost: gone.size > 0 && "looks" in saved && !(saved as RaceSpriteFoundation).looks.length };
}

async function raceFoundation(tx: WorldConnection, raceId: number | null | undefined): Promise<RaceSpriteFoundation | null> {
  if (!raceId) return null;
  const record = await storedAppearance(tx, { kind: "race", id: raceId });
  if (record?.document === null) return null;
  const saved = raceSpriteFoundation.safeParse(record?.document);
  const standard = saved.success && !record?.lost ? null : await siteRaceOf(tx, raceId);
  if (saved.success && !standard) return saved.data;
  return standard ? { ...standard.foundation, forms: reviewedRaceFormFamilies((await knownForms(tx, { kind: "race", id: raceId })).map(form => form.key)) } : null;
}

async function siteRaceOf(tx: WorldConnection, raceId: number) {
  const [record] = await tx.select({ id: race.id, name: race.name, sourceSystem: race.sourceSystem, isSystemCanon: race.isSystemCanon, createdByUserId: race.createdByUserId }).from(race).where(eq(race.id, raceId));
  return record ? siteRace(record) : null;
}

/** What comes with the site for an Item: its picture, and how it looks on a man and on a woman. */
async function siteItemOf(itemId: number, equipment: boolean | undefined) {
  const [record] = await db.select({ canonicalId: item.canonicalId, name: item.name, isSystemCanon: item.isSystemCanon, createdByUserId: item.createdByUserId, armor: armorProfile.itemId })
    .from(item).leftJoin(armorProfile, eq(armorProfile.itemId, item.id)).where(eq(item.id, itemId));
  const worn = record && equipment ? dressed(siteModel)!.looks.flatMap(({ name, look }) => {
    const pieces = spriteAppearanceReferences(look).flatMap(ref => { const piece = bundledSpriteAsset(ref)!; return [piece, ...spritePictureReferences(ref, piece.sprite).map(other => bundledSpriteAsset(other)!)]; }).map(bundledSprite);
    const gear = siteGear(record, [pieces[0].sprite.alignment], { armor: record.armor !== null, hand: isHeldGear(record) ? "main-hand" : undefined });
    return gear.length ? [{ name, layers: [...composed({ primary: look, assets: pieces }), ...gear] }] : [];
  }) : [];
  return { picture: record ? siteItemPicture(record) : null, worn };
}

/** A Race shows its bodies bare. A person starts in plain clothes, until somebody chooses others. */
function dressed(foundation: RaceSpriteFoundation | null) {
  return foundation && { ...foundation, looks: foundation.looks.map(entry => {
    const body = bundledSpriteAsset(entry.look.body), worn = new Set(entry.look.components.map(ref => { const sprite = bundledSpriteAsset(ref)?.sprite; return sprite?.kind === "layer" ? sprite.component : ""; }));
    const clothes = body ? ["linen-shirt", "trousers", "boots"].flatMap(piece => sitePiece(body.sprite.alignment, piece) ?? []).filter(({ sprite }) => sprite.kind === "layer" && !worn.has(sprite.component)) : [];
    return { ...entry, look: { ...entry.look, components: [...entry.look.components, ...clothes.map(bundledSpriteReference)] } };
  }) };
}

/** A look with all its pictures, or nothing if one of them is gone. */
async function lookOf(tx: WorldConnection, userId: string, primary: SpriteAppearance, purpose: "assign" | "saved-view", pins?: readonly SpriteReference[]): Promise<Look | null> {
  const assets: ResolvedSpriteArtwork[] = [];
  try {
    for (const ref of spriteAppearanceReferences(primary)) {
      if (pins && !pins.some(pin => spriteReferenceKey(pin) === spriteReferenceKey(ref))) return null;
      assets.push(...await resolveSpritePiece(tx, userId, ref, purpose));
    }
    return { primary, assets };
  } catch (error) {
    if (error instanceof WorldError && [404, 409].includes(error.status)) return null;
    throw error;
  }
}

/** How somebody of this Race looks as long as nobody chose a look for them. */
async function startingLook(tx: WorldConnection, userId: string, foundation: RaceSpriteFoundation | null, sex: string | undefined) {
  const look = raceStartingLook(dressed(foundation), sex);
  return look && lookOf(tx, userId, look, "assign");
}

/** How a form looks: as its Race has it, or else as it ships with the site. */
async function formLook(tx: WorldConnection, userId: string, foundation: RaceSpriteFoundation | null, key: string) {
  const preference = foundation?.forms.find(option => option.formKey === key), standard = siteForm(key)?.figure;
  if (preference?.defaultArtwork) return lookOf(tx, userId, { kind: "complete", artwork: preference.defaultArtwork }, "assign");
  return standard && preference?.defaultArtwork === undefined && (!preference || preference.bodyFamily === standard.sprite.bodyFamily) ? standardLook(standard) : null;
}

/** The Character reader already authorizes access to its exact saved or offered race. */
export async function readAuthorizedRaceSpriteFoundation(raceId: number) {
  return dressed(await raceFoundation(db, raceId));
}

export async function readAuthorizedCharacterAppearance(characterId: number) {
  const record = await storedAppearance(db, { kind: "character", id: characterId });
  if (!record) return undefined;
  return { revision: record.revision, document: spriteAppearanceSet.nullable().parse(record.document) };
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
function standardLook(figure: Parameters<typeof bundledSprite>[0]): Look {
  const piece = bundledSprite(figure);
  return { primary: { kind: "complete", artwork: piece.ref }, assets: [piece] };
}

/** How a Creature looks: as somebody saved it, or else the figure that ships with the site. */
async function creatureLook(tx: WorldConnection, userId: string, creatureId: number | null | undefined): Promise<Look | null> {
  if (!creatureId) return null;
  const saved = spriteAppearanceSet.safeParse((await storedAppearance(tx, { kind: "creature", id: creatureId }))?.document).data?.primary;
  const standard = await siteCreatureOf(tx, creatureId);
  return (saved && await lookOf(tx, userId, saved, "assign")) ?? (standard && standardLook(standard.figure));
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
  const foundation = subject.kind === "race" ? await raceFoundation(db, subject.id) : dressed(await raceFoundation(db, access.raceId));
  const looks = (await Promise.all((foundation?.looks ?? []).map(entry => lookOf(db, userId, entry.look, "assign")))).filter(look => look !== null);
  // How this one looks as long as nobody chose a look. A Creature has the figure that ships with the site, an NPC made from it looks like it, and everyone else starts with the look of their Race.
  const siteRecord = await siteCreatureOf(db, subject.kind === "creature" ? subject.id : access.creatureId), sameRace = raceStartingLook(foundation, access.sex);
  const sitePerson = subject.kind === "race" ? await siteRaceOf(db, subject.id) : null, siteItem = subject.kind === "item" ? await siteItemOf(subject.id, access.equipment) : null;
  const standard = subject.kind === "creature" ? siteRecord && standardLook(siteRecord.figure)
    : subject.kind === "character" ? await creatureLook(db, userId, access.creatureId) ?? looks.find(look => look.primary === sameRace) ?? null : null;
  const primary = record?.document && "primary" in record.document ? record.document.primary : null;
  const own = primary && artworks.find(asset => asset && spriteReferenceKey(asset.ref) === spriteReferenceKey(primary.kind === "modular" ? primary.body : primary.artwork));
  // Changing the body keeps the gear, so it comes along for every body that can be chosen.
  const bodies = [own, ...[...standard ? [standard] : [], ...looks].flatMap(look => look.assets)].filter(asset => !!asset && asset.sprite.kind !== "layer") as ResolvedSpriteArtwork[];
  const equipped = subject.kind === "character" ? await db.transaction(tx => equippedLayers(tx, userId, subject.id, bodies)) : [];
  const forms = await Promise.all((await knownForms(db, subject, access.raceId)).map(async form =>
    ({ ...form, suggested: (await formLook(db, userId, foundation, form.key))?.assets[0] ?? null, picture: siteForm(form.key)?.picture ?? null })));
  const activeForm = subject.kind === "character" ? await activeFormOf(db, subject.id) : null;
  await targetAccess(db, userId, subject);
  const document = record?.lost && foundation ? { ...foundation, illustration: record.document?.illustration } : record?.document;
  const authorizedDocument = !access.canEdit && document && "variants" in document
    ? { ...document, variants: document.variants.filter(ref => artworks.some(asset => asset && spriteReferenceKey(asset.ref) === spriteReferenceKey(ref))) }
    : document;
  return {
    canEdit: access.canEdit, canPublish: access.canPublish, revision: record?.revision ?? 0, document: authorizedDocument ?? null,
    isPlayerCharacter: access.isPlayerCharacter ?? false,
    foundation, looks: looks.flatMap(look => look.assets), standard, forms, activeForm, illustration, picture: illustration ? null : siteRecord?.picture ?? sitePerson?.picture ?? siteItem?.picture ?? null, assets: artworks.filter(artwork => artwork !== null), equipped,
    mechanicalSize: access.size ?? null, worn: siteItem?.worn ?? [],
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
      for (const { look } of foundation.looks) {
        for (const ref of spriteAppearanceReferences(look)) await pin(ref);
        try { resolveSpriteComposition(look, artwork, foundation); }
        catch (error) { throw new WorldError(error instanceof Error ? error.message : "The starting look is incompatible.", 409); }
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
    // A Race can offer more bodies than its own, but only its creator decides which.
    const offered = new Set([...foundation?.looks.map(({ look }) => look.body) ?? [], ...foundation?.library ?? []].map(spriteReferenceKey));
    const validate = async (appearance: NonNullable<SpriteAppearanceSet["primary"]>, family: RaceSpriteFoundation | null) => {
      for (const ref of spriteAppearanceReferences(appearance)) await pin(ref);
      try { resolveSpriteComposition(appearance, artwork, family ?? undefined); }
      catch (error) { throw new WorldError(error instanceof Error ? error.message : "This sprite combination is unavailable.", 409); }
    };
    if (definition.primary) {
      if (access.raceId && !foundation) throw new WorldError("This race has no reviewed body family. Ask its creator to set one up before assigning a primary sprite.", 409);
      await validate(definition.primary, foundation);
      if (foundation && definition.primary.kind === "modular" && bundledSpriteAsset(definition.primary.body) && !offered.has(spriteReferenceKey(definition.primary.body)) && !retained.has(spriteReferenceKey(definition.primary.body))) {
        throw new WorldError("That body belongs to another Race.", 409);
      }
    }
    for (const form of definition.forms) {
      if (form.formKey && !forms.has(form.formKey)) throw new WorldError("Choose a form belonging to this record.", 409);
      const family = foundation?.forms.find(saved => saved.formKey === form.formKey)?.bodyFamily;
      await validate(form.artwork, family && foundation ? { ...foundation, bodyFamily: family } : null);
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
  // A page can send what it was shown, with empty entries. They aren't part of a look.
  document = JSON.parse(JSON.stringify(document)) as typeof document;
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
  const { sprite, site } = await resolveSpriteArtwork(db, userId, ref, purpose);
  const image = await spriteSheet(ref, sprite, dye, site);
  await targetAccess(db, userId, subject);
  await resolveSpriteArtwork(db, userId, ref, purpose);
  return image;
}

/** Somebody as they are right now: in their form, or dressed with their gear. Art that may not be used for this is left out. */
async function presentLayers(userId: string, subject: AppearanceTarget, use: "display" | "print") {
  const layers = presentLook(await readAppearance(userId, subject));
  if (!layers) return null;
  const gear = (layer: ResolvedSpriteArtwork) => layer.sprite.kind === "layer" && !!layer.sprite.equipment;
  const allowed = await Promise.all(layers.map(async layer => {
    if (layer.site) return true;
    try {
      if (use === "print") await assertSourceUse(db, await assetRightsId(db, layer.ref.assetId, layer.ref.assetVersion), ["print"]);
      if (gear(layer)) await spriteSheet(layer.ref, layer.sprite, layer.dye);
      return true;
    } catch (error) {
      // Gear that can't be shown is left off. The figure itself is needed.
      if (gear(layer) && error instanceof WorldError && [404, 409, 503].includes(error.status)) return false;
      throw error;
    }
  }));
  return layers.filter((_, i) => allowed[i]);
}

/** A small standing figure, for lists of Characters and Creatures. */
export async function readSmallFigure(userId: string, subject: AppearanceTarget) {
  const layers = await presentLayers(userId, subject, "display");
  if (!layers) notAvailable();
  const pose = spriteFrame(layers, "south", "idle", 0), pixels = Math.min(pose.find(part => !part.place)!.pixels, smallSpritePixels);
  const image = await drawPoses([pose], 1, pixels * spriteRoom(layers));
  await targetAccess(db, userId, subject);
  return image;
}

/** The figure for the printed sheet: the realistic one with its hit numbers, or else the one from the map, cut to its own size. */
export async function readPrintableFigure(userId: string, characterId: number): Promise<{ image: Buffer; width: number; height: number; hits?: readonly (readonly [number, number])[] } | null> {
  const subject = { kind: "character", id: characterId } as const;
  try {
    const layers = await presentLayers(userId, subject, "print");
    if (!layers) return null;
    const figure = sheetFigure(layers);
    if (figure) {
      // A small person fills the place on the paper as well as a tall one.
      const { data: image, info } = await sharp(await drawSheetFigure(figure)).trim({ background: "#0000", threshold: 1 }).png().toBuffer({ resolveWithObject: true });
      const x = figure.box.x - (info.trimOffsetLeft ?? 0), y = figure.box.y - (info.trimOffsetTop ?? 0);
      await targetAccess(db, userId, subject);
      return { image, width: info.width, height: info.height, ...(figure.hits ? { hits: figure.hits.map(([left, top]) => [left - x, top - y] as const) } : {}) };
    }
    const pose = spriteFrame(layers, "south", "idle", 0), pixels = pose.find(part => !part.place)!.pixels, image = await drawPoses([pose], 1, pixels);
    await targetAccess(db, userId, subject);
    const bounds = visibleSpriteBounds(await sharp(image).ensureAlpha().raw().toBuffer(), pixels, 1, [0]);
    if (!bounds) return null;
    const { left, top, right, bottom } = bounds, width = right - left, height = bottom - top;
    return { image: await sharp(image).extract({ left, top, width, height }).png().toBuffer(), width, height };
  } catch (error) {
    if (!(error instanceof WorldError) || [404, 409, 503].includes(error.status)) return null;
    throw error;
  }
}
