import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import type { db } from "@/db";
import { campaignCharacter, campaignCharacterSkillAllocation } from "@/db/realm-schema";
import { skill } from "@/db/skill-schema";
import { campaignSessionPeriodicHealthEffect as periodic } from "@/db/tabletop-operations-schema";
import { POISON_IMMUNITY, POISON_RESISTANCE, type PoisonDefense, type PoisonStanding } from "./poison";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Poison Resistance and Poison Immunity, each from its own record. */
export async function readPoisonDefenses(tx: Tx, characterId: number): Promise<PoisonDefense[]> {
  if (characterId < 0) return [];
  const [person] = await tx.select({ owner: campaignCharacter.playerUserId, kind: campaignCharacter.npcKind }).from(campaignCharacter).where(eq(campaignCharacter.id, characterId)).limit(1);
  if (!person || person.kind === "creature") return [];
  const defenses: PoisonDefense[] = [];
  const { loadCharacterDerivedAbilitiesInTransaction } = await import("@/features/derived-abilities/character-derived-ability-service");
  const { catalog, resolution } = await loadCharacterDerivedAbilitiesInTransaction(tx, characterId, person.owner, false);
  const resistance = catalog.find(({ sourceExternalId }) => sourceExternalId === POISON_RESISTANCE);
  if (resistance && resolution.statuses.some(({ abilityId, possessed }) => abilityId === resistance.id && possessed)) {
    const written = [resistance.description, resistance.mechanicalEffect].map((text) => text.trim()).filter(Boolean).join(" ");
    defenses.push({ name: resistance.name, note: written || "its effect isn't written down yet, so the G.O.D. decides how much it helps." });
  }
  const immunity = await tx.select({ name: skill.name, points: campaignCharacterSkillAllocation.points }).from(campaignCharacterSkillAllocation)
    .innerJoin(skill, eq(skill.id, campaignCharacterSkillAllocation.skillId))
    .where(and(eq(campaignCharacterSkillAllocation.characterId, characterId), eq(skill.name, POISON_IMMUNITY), eq(skill.classification, "special ability"), eq(skill.isSystemCanon, true)));
  for (const { name, points } of immunity) defenses.push({ name: `${name} ${points}%`, note: "how much it stops depends on how strong the poison is, so the G.O.D. decides." });
  return defenses;
}

/** The poisons that repeat on someone in this fight, oldest first. */
export async function readActivePoisons(tx: Tx, encounterId: number, characterId?: number) {
  const found = await tx.select({ id: periodic.id, characterId: periodic.characterId, name: periodic.poison, amount: periodic.amount, application: periodic.application,
    frequency: periodic.frequency, left: periodic.remainingApplications }).from(periodic)
    .where(and(eq(periodic.encounterId, encounterId), eq(periodic.status, "active"), isNotNull(periodic.poison), ...(characterId === undefined ? [] : [eq(periodic.characterId, characterId)]))).orderBy(periodic.id);
  return found.map((row) => ({ ...row, name: row.name! }));
}

export async function readPoisonStanding(tx: Tx, characterId: number, encounterId?: number): Promise<PoisonStanding> {
  return { defenses: await readPoisonDefenses(tx, characterId),
    active: encounterId === undefined ? [] : (await readActivePoisons(tx, encounterId, characterId)).map(({ name }) => name) };
}
