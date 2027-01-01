import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { db } from "@/db";
import { skill, skillRelationship } from "@/db/skill-schema";
import { campaignSkillWhere } from "@/features/catalog-visibility/campaign-catalog-access";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";
import { SPELL_IDENTITY_BY_TRADITION } from "@/features/spell-construction/data/spellIdentity";
import type { SpellDocument, Tradition } from "@/features/spell-construction/models/spell";

/** The Spheres, Disciplines or Resonances that a Spell of this tradition can belong to in this Campaign. Callers check that the person may be there. */
export async function spellFrameworkSkills(tx: Pick<typeof db, "select">, tradition: Tradition, campaignId: number) {
  const identity = SPELL_IDENTITY_BY_TRADITION[tradition];
  const parents = tx.select({ id: skill.id }).from(skill).where(and(inArray(skill.name, [...identity.parentSkillNames]), isNull(skill.archivedAt)));
  const children = tx.select({ id: skillRelationship.skillId }).from(skillRelationship)
    .where(and(inArray(skillRelationship.relatedSkillId, parents), eq(skillRelationship.relationshipType, "parent")));
  return tx.select({ id: skill.id, name: skill.name, classification: skill.classification, tier: skill.tier }).from(skill)
    .where(and(inArray(skill.id, children), isNull(skill.archivedAt), campaignSkillWhere(campaignId), identity.tier === undefined ? undefined : eq(skill.tier, identity.tier)))
    .orderBy(asc(skill.name), asc(skill.id));
}

/** A Spell keeps the Sphere that it was saved with. A new choice has to be one of this Campaign's. */
export async function requireCampaignFramework(tx: Pick<typeof db, "select">, { frameworkSkillId, tradition }: SpellDocument, campaignId: number, saved?: unknown) {
  if (frameworkSkillId === undefined || (saved !== undefined && parseSpellDocument(saved).frameworkSkillId === frameworkSkillId)) return;
  if ((await spellFrameworkSkills(tx, tradition, campaignId)).some(({ id }) => id === frameworkSkillId)) return;
  throw new Error(`This Campaign doesn't have the ${SPELL_IDENTITY_BY_TRADITION[tradition].label} of this Spell. Choose another one.`);
}
