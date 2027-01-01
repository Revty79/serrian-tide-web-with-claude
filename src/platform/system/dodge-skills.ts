import "server-only";
import { eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { skill } from "@/db/skill-schema";
import { chooseForDodge, readDodgeSkills } from "@/features/tabletop-operations/dodge-skills";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";

/** The Skills for Dodge, and every other Skill an administrator can look up and add. */
export async function dodgeSkills() {
  const { choices, relationships } = await readDodgeSkills(db);
  const rows = await db.select({ id: skill.id, name: skill.name, classification: skill.classification, tier: skill.tier, official: skill.isSystemCanon, maker: user.username })
    .from(skill).leftJoin(user, eq(user.id, skill.createdByUserId)).where(isNull(skill.archivedAt)).orderBy(skill.name, skill.id);
  const named = (ids: number[]) => ids.flatMap(id => rows.find(row => row.id === id)?.name ?? []);
  const counting = choices.filter(({ reviewState, conditional }) => reviewState === "approved" && !conditional);
  const count = new Set(counting.flatMap(({ endpointSkillId, below }) => [endpointSkillId, ...below]));
  const parents = Map.groupBy(relationships.filter(({ relationshipType }) => relationshipType === "parent"), ({ skillId }) => skillId);
  return {
    counting: counting.map(({ endpointSkillId, below, above }) => ({ id: endpointSkillId, name: named([endpointSkillId])[0] ?? "An archived Skill", below: named(below).sort(), without: [...named(above), "DEX"].join(", then ") }))
      .map((entry, i) => ({ ...entry, always: counting[i].id === 0 })),
    skills: rows.filter(({ classification }) => classification.toLowerCase() === "standard").map(({ id, name, tier, official, maker }) => ({
      id, name, tier, under: named((parents.get(id) ?? []).map(({ relatedSkillId }) => relatedSkillId)).join(", "), from: official ? "official" : maker ? `by ${maker}` : "starter library", counts: count.has(id),
    })),
  };
}

const administrator = (member: Member) => { if (!member.roles.includes("admin")) throw new Refused("Only an administrator can choose the Skills for Dodge."); };

async function change(member: Member, id: number, on: boolean, name: string) {
  const changed = await db.transaction(async tx => {
    if (!await chooseForDodge(tx, id, on, member.id)) return false;
    await recordEvent(tx, { actorId: member.id, action: on ? "setting.dodge-skill-added" : "setting.dodge-skill-removed", subject: name });
    return true;
  });
  if (!changed) throw new Refused(on ? "That Skill already counts for Dodge." : "That Skill no longer counts for Dodge.");
  return name;
}

export async function addDodgeSkill(member: Member, id: number) {
  administrator(member);
  const pick = (await dodgeSkills()).skills.find(entry => entry.id === id);
  if (!pick) throw new Refused("Choose a standard Skill from the list.");
  if (pick.counts) throw new Refused("That Skill already counts for Dodge.");
  return change(member, id, true, pick.name);
}

export async function removeDodgeSkill(member: Member, id: number) {
  administrator(member);
  const found = (await dodgeSkills()).counting.find(entry => entry.id === id && !entry.always);
  if (!found) throw new Refused("That Skill no longer counts for Dodge.");
  return change(member, id, false, found.name);
}
