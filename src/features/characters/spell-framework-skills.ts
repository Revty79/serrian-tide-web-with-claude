import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { db } from "@/db";
import { skill, skillRelationship } from "@/db/skill-schema";
import { SPELL_IDENTITY_BY_TRADITION } from "@/features/spell-construction/data/spellIdentity";
import type { Tradition } from "@/features/spell-construction/models/spell";

/** The Spheres, Disciplines or Resonances that a Spell of this tradition can belong to. */
export async function spellFrameworkSkills(tx: Pick<typeof db, "select">, tradition: Tradition) {
  const identity = SPELL_IDENTITY_BY_TRADITION[tradition];
  const parents = tx.select({ id: skill.id }).from(skill).where(and(inArray(skill.name, [...identity.parentSkillNames]), isNull(skill.archivedAt)));
  const children = tx.select({ id: skillRelationship.skillId }).from(skillRelationship)
    .where(and(inArray(skillRelationship.relatedSkillId, parents), eq(skillRelationship.relationshipType, "parent")));
  return tx.select({ id: skill.id, name: skill.name, classification: skill.classification, tier: skill.tier }).from(skill)
    .where(and(inArray(skill.id, children), isNull(skill.archivedAt), identity.tier === undefined ? undefined : eq(skill.tier, identity.tier)))
    .orderBy(asc(skill.name), asc(skill.id));
}
