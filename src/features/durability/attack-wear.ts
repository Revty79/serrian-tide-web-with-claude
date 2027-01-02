import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { db } from "@/db";
import { campaignCharacterFirearmEvent as firings, campaignSessionEncounterEffect as effects, campaignSessionEncounterEffectPlan as plans, campaignSessionEncounterFirearmAttack as shots, campaignSessionEncounterFirearmBullet as bullets, campaignSessionEncounterReaction as reactions } from "@/db/tabletop-operations-schema";
import { incomingObject as object, storedIncomingResolution } from "@/features/incoming-effects/effect-proposal";
import type { IncomingEffectResolution } from "@/features/incoming-effects/models";
import { inventoryCustodyEvent as custodyEvents } from "@/db/inventory-access-schema";
import { item, weaponProfile } from "@/db/item-schema";
import { isExplosiveWeaponType, isSupportedAmmunitionWeaponType, projectileWeaponFamily } from "@/features/items/firearm-classification";
import { shotCopies, spend } from "./ammunition";
import { absorbed, defenseWear, shotWear, strikesWithBody, weaponWear } from "./rules";
import { gearWears, wearArmor, wearDown, type Piece, type Wear } from "./wear-service";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const list = (value: unknown) => Array.isArray(value) ? value.map(object) : [];
const number = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && value.trim() && Number.isFinite(Number(value)) ? Number(value) : 0;

/** A punch, claw or bite that struck worn armor: what the armor absorbed comes back to whoever struck. */
export type Recoil = { actor: number; target: number; attack: string; amount: number; parts: string[] };
/** A bow, a crossbow or a gun whose shot was a critical failure. What it loses is the G.O.D.'s decision. */
export type Strain = { id: string; actor: number; instance: number; name: string; usual: number };
/** An arrow or a bolt that was shot, and what it lost. It lies where it was shot at. */
export type Arrow = { actor: number; target: number; item: number; instance: number | null; name: string; loss: number; cost: number; cause: string };
type Row = typeof effects.$inferSelect;
type Shot = { id: number; rounds: number; each: number; type: string; target: number; ammunition: number; blast: boolean };

/** The calculation that counted, when the blow really reached them. A miss, a defense or the G.O.D. can keep it away. */
function landed({ status, authoredValueJson }: Row): IncomingEffectResolution | null {
  const first = storedIncomingResolution(authoredValueJson), again = object(authoredValueJson).incomingRecalculation;
  const counted = object(again).schemaVersion === 1 ? again as IncomingEffectResolution : first, done = counted?.finalEffect;
  return counted && (["applied", "manual-resolved"].includes(status) || status === "declined" && done && !done.damage && !done.healing) ? counted : null;
}

async function readShot(tx: Tx, plan: typeof plans.$inferSelect): Promise<Shot | undefined> {
  const [shot] = await tx.select({ id: shots.id, rounds: shots.roundsDeclared, each: shots.roundsPerCadence, type: weaponProfile.weaponType, target: shots.targetParticipantId, ammunition: shots.ammunitionItemId, frozen: shots.frozenSnapshotJson }).from(shots)
    .innerJoin(weaponProfile, eq(weaponProfile.id, shots.weaponProfileId)).where(eq(shots.triggerDeclarationId, plan.declarationId));
  if (!shot) return;
  const { frozen, ...rest } = shot;
  return { ...rest, blast: list(object(frozen).blast).length > 0 };
}
/** How many rounds this part of a shot fired. Everything else fires all of them at once. */
const fired = ({ rounds, each }: Shot, portion: number) => portion ? Math.min(each, rounds - (portion - 1) * each) : rounds;

/** The arrows or bolts that were shot, each with its own wear. Rounds for guns, and what explodes, are used up. */
async function arrowsOf(tx: Tx, plan: typeof plans.$inferSelect, shot: Shot, rows: Row[], wears: boolean): Promise<Arrow[]> {
  const worn = await shotCopies(tx, plan.sourceInstanceId!), count = fired(shot, plan.firearmPortion), actor = plan.actorParticipantId;
  const [kind] = await tx.select({ name: item.name, maximum: item.durability, type: weaponProfile.weaponType }).from(item).innerJoin(weaponProfile, eq(weaponProfile.itemId, item.id)).where(eq(item.id, shot.ammunition));
  if (!wears || !kind?.maximum || !projectileWeaponFamily(shot.type) || shot.blast || isExplosiveWeaponType(kind.type)) {
    await spend(tx, worn);
    return [];
  }
  const cause = (index: number) => `plan:${plan.id}:arrow:${index}`;
  const [lies] = await tx.select({ id: custodyEvents.id }).from(custodyEvents).where(and(eq(custodyEvents.characterId, actor), eq(custodyEvents.requestKey, cause(1))));
  if (lies) return [];
  const [load] = await tx.select({ before: firings.beforeStateJson }).from(firings).where(and(eq(firings.itemInstanceId, plan.sourceInstanceId!), sql`${firings.metadataJson}->>'firearmAttackId' = ${String(shot.id)}`)).orderBy(asc(firings.id)).limit(1);
  const first = plan.firearmPortion ? (plan.firearmPortion - 1) * shot.each : 0;
  return Array.from({ length: count }, (_, i) => {
    const row = rows.find(({ effectKey }) => effectKey === `firearm-bullet:${first + i + 1}`), counted = row && landed(row);
    const hit = counted && counted.input.source.mechanicalEffectKind === "health.damage" ? counted : null;
    return { actor, target: shot.target, item: shot.ammunition, instance: worn[i - (count - worn.length)] ?? null, name: kind.name, cost: number(object(load?.before).loadedAmmunitionUnitCostCredits), cause: cause(i + 1),
      loss: hit ? weaponWear(hit.input.effect.amount ?? 0, number(object(row!.authoredValueJson).authoredDamage), absorbed(hit).total) : 0 };
  });
}

/** Everything that wears once an attack, a shot or a Spell is over. It reads the finished plan, so a ruling of the G.O.D. is in it. The same plan counts once. */
export async function wearOfPlan(tx: Tx, { campaignId, encounterId, planId }: { campaignId: number; encounterId: number; planId: number }): Promise<{ worn: Wear[]; recoil: Recoil[]; strain?: Strain; arrows?: Arrow[] }> {
  const [plan] = await tx.select().from(plans).where(and(eq(plans.id, planId), eq(plans.encounterId, encounterId)));
  if (!plan || !["applied", "declined"].includes(plan.status)) return { worn: [], recoil: [] };
  const rows = await tx.select().from(effects).where(eq(effects.planId, planId)).orderBy(asc(effects.id));
  const source = object(plan.sourceSnapshotJson), data = object(source.authoredData), shot = plan.sourceIdentity.startsWith("firearm-attack:");
  const taken = new Map<number, Record<string, number>>(), used: { row: Row; total: number; base: number; soaked: number }[] = [];
  for (const row of rows) {
    const counted = landed(row);
    if (!counted || counted.input.source.mechanicalEffectKind !== "health.damage") continue;
    const { worn, total: soaked } = absorbed(counted), armor = taken.get(row.targetParticipantId) ?? {};
    for (const [key, amount] of Object.entries(worn)) armor[key] = (armor[key] ?? 0) + amount;
    taken.set(row.targetParticipantId, armor);
    if (row.effectKey.startsWith("ordinary-attack:target:")) used.push({ row, soaked, total: counted.input.effect.amount ?? 0, base: number(object(row.calculatedValueJson).authoredBase ?? data.damage) });
  }

  const recoil: Recoil[] = [], attack = String(data.attackName ?? source.displayName ?? "");
  const mode = (object(data.range).attackMode ?? object(data.authoring).mode) as string | null | undefined;
  if (["race-natural-attack", "creature-attack"].includes(plan.sourceKind) && strikesWithBody(attack, mode))
    for (const { row } of used) {
      const counted = landed(row)!, amount = Math.ceil(Object.values(absorbed(counted).worn).reduce((sum, value) => sum + value, 0));
      const anatomy = object(data.anatomy), parts = Array.isArray(anatomy.hpPoolIds) ? anatomy.hpPoolIds.filter((id): id is string => typeof id === "string") : [];
      if (amount > 0) recoil.push({ actor: plan.actorParticipantId, target: row.targetParticipantId, attack, amount, parts });
    }
  const wears = await gearWears(tx, campaignId), fire = shot && plan.sourceInstanceId ? await readShot(tx, plan) : undefined;
  const arrows = fire ? await arrowsOf(tx, plan, fire, rows, wears) : [];
  if (!wears) return { worn: [], recoil };

  const result: Wear[] = [];
  let strain: Strain | undefined;
  const wear = async (piece: Piece, amount: number, cause: string, reason: string) => {
    const done = await wearDown(tx, piece, amount, `plan:${planId}:${cause}`, reason, encounterId);
    if (done) result.push(done);
  };
  const type = String(data.weaponType ?? ""), actor = plan.actorParticipantId;
  const weapon: Piece = plan.sourceInstanceId ? { characterId: actor, instanceId: plan.sourceInstanceId } : { characterId: actor, instanceId: null, itemId: number(data.itemId), state: "wielded" };
  if (shot && plan.sourceInstanceId && fire) {
    // Every shot wears what fired it, whether it hits or not.
    const usual = shotWear(fire.type) * fired(fire, plan.firearmPortion), failed = object(object(plan.governingRollSnapshotJson).resolution).criticalFailure === true;
    if (!failed) await wear(weapon, usual, "shot", "Fired it");
    else if (plan.firearmPortion <= 1 && usual) strain = { id: `plan:${planId}:shot`, actor, instance: plan.sourceInstanceId, name: String(source.displayName ?? "").split(" — ")[0], usual };
  } else if (plan.sourceKind === "weapon" && actor > 0 && !isExplosiveWeaponType(type)) {
    if (isSupportedAmmunitionWeaponType(type) && object(data.range).attackMode === "ranged") await wear(weapon, shotWear(type), "shot", "Fired it");
    else for (const { row, total, base, soaked } of used) await wear(weapon, weaponWear(total, base, soaked), `weapon:${row.targetParticipantId}`, "Struck with it");
  }
  for (const [characterId, pieces] of taken) if (characterId > 0) result.push(...await wearArmor(tx, characterId, pieces, `plan:${planId}`, encounterId));
  // Whoever blocked or parried. The blow never landed, so the attacker's own weapon loses nothing.
  const defense = object(plan.defenseResolutionJson), held = new Set([...list(object(defense.objective ?? defense).outcomes).filter(({ defenseSucceeded }) => defenseSucceeded === true).map(({ reactionId }) => Number(reactionId)),
    ...list(defense.tableRulings).filter(({ success }) => success === true).map(({ reaction }) => Number(reaction))]);
  if (held.size) {
    const answers = await tx.select().from(reactions).where(and(eq(reactions.encounterId, encounterId), inArray(reactions.id, [...held]), inArray(reactions.reactionType, ["block", "parry"]))).orderBy(asc(reactions.id));
    const stoppedShots = shot ? await tx.select({ by: bullets.cancelledByReactionId, damage: bullets.grossDamage }).from(bullets).innerJoin(shots, eq(shots.id, bullets.attackId)).where(and(eq(shots.triggerDeclarationId, plan.declarationId),
      inArray(bullets.cancelledByReactionId, answers.map(({ id }) => id)))) : [];
    for (const answer of answers) {
      if (!answer.defendingItemId || answer.reactorCharacterId < 0) continue;
      const struck = rows.find(({ effectKey, targetParticipantId }) => effectKey === `ordinary-attack:target:${answer.protectedTargetCharacterId}` && targetParticipantId === answer.protectedTargetCharacterId);
      const stopped = shot ? stoppedShots.filter(({ by }) => by === answer.id).reduce((sum, { damage }) => sum + (damage ?? 0), 0)
        : struck && !landed(struck) ? number(object(struck.calculatedValueJson).grossDamage) : 0;
      await wear(answer.defendingInstanceId ? { characterId: answer.reactorCharacterId, instanceId: answer.defendingInstanceId } : { characterId: answer.reactorCharacterId, instanceId: null, itemId: answer.defendingItemId, state: "wielded" }, defenseWear(stopped), `defense:${answer.id}`, answer.reactionType === "block" ? "Blocked with it" : "Parried with it");
    }
  }
  return { worn: result, recoil, strain, arrows };
}
