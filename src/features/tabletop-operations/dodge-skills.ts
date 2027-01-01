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

/** Every Skill chosen for Dodge, with those below and above it. The site's own Evasion has the number 0 here. */
export async function readDodgeSkills(source: Pick<typeof db, "select">) {
  const chosen = await source.select().from(defenseSkillPathMapping)
    .where(eq(defenseSkillPathMapping.defenseType, "dodge"))
    .orderBy(asc(defenseSkillPathMapping.id));
  const named = await source.select({ id: skill.id, official: skill.isSystemCanon, maker: skill.createdByUserId, archivedAt: skill.archivedAt })
    .from(skill).where(eq(skill.name, ALWAYS)).orderBy(asc(skill.id));
  const relationships = await source.select({
    skillId: skillRelationship.skillId,
    relatedSkillId: skillRelationship.relatedSkillId,
    relationshipType: skillRelationship.relationshipType,
    sortOrder: skillRelationship.sortOrder,
  }).from(skillRelationship).orderBy(asc(skillRelationship.sortOrder), asc(skillRelationship.id));
  const ours = named.filter(({ archivedAt }) => !archivedAt), evasion = ours.find(({ official }) => official) ?? ours.find(({ maker }) => !maker);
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
