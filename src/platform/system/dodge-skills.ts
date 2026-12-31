import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { skill, skillRelationship } from "@/db/skill-schema";
import { defenseSkillPathMapping as mapping } from "@/db/tabletop-operations-schema";
import { validateCanonicalSkillPath } from "@/features/items/weapon-skill-governance";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";

/**
 * The Skills a Character dodges with. No rule names one, so an administrator chooses. With more than one, the
 * Character's best counts, and someone without them falls back on the Skill above and then on its Attribute.
 */
export async function dodgeSkills() {
  const rows = await db.select({ id: mapping.id, skillId: mapping.endpointSkillId, state: mapping.reviewState, conditional: mapping.conditional }).from(mapping).orderBy(asc(mapping.sortOrder), asc(mapping.id));
  const skills = await db.select({ id: skill.id, name: skill.name, classification: skill.classification, tier: skill.tier, primaryAttribute: skill.primaryAttribute, secondaryAttribute: skill.secondaryAttribute,
    official: skill.isSystemCanon, archivedAt: skill.archivedAt }).from(skill).orderBy(asc(skill.name), asc(skill.id));
  const relationships = await db.select({ id: skillRelationship.id, skillId: skillRelationship.skillId, relatedSkillId: skillRelationship.relatedSkillId, relationshipType: skillRelationship.relationshipType, sortOrder: skillRelationship.sortOrder }).from(skillRelationship);
  const falls = (id: number) => { const path = validateCanonicalSkillPath(id, skills, relationships); return path.valid ? [...path.endpointToRoot.slice(1).map(({ name }) => name), path.fallbackAttribute].filter(Boolean).join(", then ") : null; };
  const chosen = rows.filter(({ state, conditional }) => state === "approved" && !conditional).map(({ id, skillId }) => ({ id, name: skills.find(entry => entry.id === skillId)?.name ?? "Missing Skill", falls: falls(skillId) }));
  const offered = skills.filter(entry => entry.official && !entry.archivedAt && entry.classification?.toLowerCase() === "standard" && !rows.some(({ skillId }) => skillId === entry.id));
  // Two Skills can share a name. The number tells them apart.
  return { chosen, offered: offered.map(({ id, name }) => ({ id, label: offered.some(other => other.id !== id && other.name === name) ? `${name} (${id})` : name })) };
}

const administrator = (member: Member) => { if (!member.roles.includes("admin")) throw new Refused("Only an administrator can choose the Skills for Dodge."); };

export async function addDodgeSkill(member: Member, label: string) {
  administrator(member);
  const { chosen, offered } = await dodgeSkills(), pick = offered.find(entry => entry.label.toLowerCase() === label.trim().toLowerCase());
  if (!pick) throw new Refused(chosen.some(({ name }) => name.toLowerCase() === label.trim().toLowerCase()) ? "That Skill already counts for Dodge." : "Choose an official Skill from the list.");
  await db.transaction(async tx => {
    const [added] = await tx.insert(mapping).values({ endpointSkillId: pick.id, reviewState: "approved", sortOrder: chosen.length, updatedByUserId: member.id }).onConflictDoNothing().returning({ id: mapping.id });
    if (!added) throw new Refused("That Skill already counts for Dodge.");
    await recordEvent(tx, { actorId: member.id, action: "setting.dodge-skill-added", subject: pick.label });
  });
  return pick.label;
}

export async function removeDodgeSkill(member: Member, id: number) {
  administrator(member);
  return db.transaction(async tx => {
    const [found] = await tx.select({ name: skill.name }).from(mapping).innerJoin(skill, eq(skill.id, mapping.endpointSkillId)).where(eq(mapping.id, id));
    const [gone] = await tx.delete(mapping).where(eq(mapping.id, id)).returning({ id: mapping.id });
    if (!found || !gone) throw new Refused("That Skill no longer counts for Dodge.");
    await recordEvent(tx, { actorId: member.id, action: "setting.dodge-skill-removed", subject: found.name });
    return found.name;
  });
}
