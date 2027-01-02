import "server-only";

import { and, asc, eq } from "drizzle-orm";
import type { db } from "@/db";
import { skill, skillRelationship } from "@/db/skill-schema";
import { defenseSkillPathMapping } from "@/db/tabletop-operations-schema";
import { skillsOnBranch } from "@/features/skills/recursive-skill-library";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The owner's rule, December 31, 2026: Evasion dodges, and so does any Skill under it. */
const ALWAYS = "Evasion";
const isDodge = (skillId: number) => and(eq(defenseSkillPathMapping.defenseType, "dodge"), eq(defenseSkillPathMapping.endpointSkillId, skillId));

type Source = Pick<typeof db, "select">;

/** The site's own Skill with this name. */
async function ownSkill(source: Source, name: string) {
  const named = (await source.select({ id: skill.id, official: skill.isSystemCanon, maker: skill.createdByUserId, archivedAt: skill.archivedAt })
    .from(skill).where(eq(skill.name, name)).orderBy(asc(skill.id))).filter(({ archivedAt }) => !archivedAt);
  return named.find(({ official }) => official) ?? named.find(({ maker }) => !maker);
}

const readRelationships = (source: Source) => source.select({
  skillId: skillRelationship.skillId,
  relatedSkillId: skillRelationship.relatedSkillId,
  relationshipType: skillRelationship.relationshipType,
  sortOrder: skillRelationship.sortOrder,
}).from(skillRelationship).orderBy(asc(skillRelationship.sortOrder), asc(skillRelationship.id));

/** What counts for a punch, a kick, and a Block or Parry without a weapon: Hand to Hand Combat and any Skill under it. */
export async function readUnarmedSkills(source: Source) {
  const own = await ownSkill(source, "Hand to Hand Combat");
  return own ? [own.id, ...skillsOnBranch(own.id, "below", await readRelationships(source))] : [];
}

/** Every Skill chosen for Dodge, with those below and above it. The site's own Evasion has the number 0 here. */
export async function readDodgeSkills(source: Source) {
  const chosen = await source.select().from(defenseSkillPathMapping)
    .where(eq(defenseSkillPathMapping.defenseType, "dodge"))
    .orderBy(asc(defenseSkillPathMapping.id));
  const evasion = await ownSkill(source, ALWAYS), relationships = await readRelationships(source);
  const choices = [
    ...evasion ? [{ id: 0, endpointSkillId: evasion.id, reviewState: "approved", conditional: false, circumstanceLabel: "" }] : [],
    ...chosen.filter(({ endpointSkillId }) => endpointSkillId !== evasion?.id),
  ].map(({ id, endpointSkillId, reviewState, conditional, circumstanceLabel }) => ({
    id, endpointSkillId, conditional, circumstanceLabel,
    reviewState: reviewState === "approved" ? "approved" as const : "review-required" as const,
    below: skillsOnBranch(endpointSkillId, "below", relationships),
    above: skillsOnBranch(endpointSkillId, "above", relationships),
  }));
  return { choices, relationships };
}

/** Whether this Skill was chosen itself. One below a chosen Skill counts without it. */
export async function isChosenForDodge(tx: Transaction, skillId: number) {
  return (await tx.select({ id: defenseSkillPathMapping.id }).from(defenseSkillPathMapping).where(isDodge(skillId))).length > 0;
}

/** Gives whether anything changed. The caller has checked that this person may change the Skill. */
export async function chooseForDodge(tx: Transaction, skillId: number, on: boolean, userId: string) {
  const changed = on
    ? await tx.insert(defenseSkillPathMapping).values({ endpointSkillId: skillId, reviewState: "approved", updatedByUserId: userId }).onConflictDoNothing().returning({ id: defenseSkillPathMapping.id })
    : await tx.delete(defenseSkillPathMapping).where(isDodge(skillId)).returning({ id: defenseSkillPathMapping.id });
  return changed.length > 0;
}
