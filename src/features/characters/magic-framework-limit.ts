import { SPELL_IDENTITY_BY_TRADITION } from "@/features/spell-construction/data/spellIdentity";

import { getCharacterMagicSystem, getEffectiveSkillPoints, getRacialSkillGrant, type CharacterMagicSystem } from "./character-rules";
import type { CharacterAggregate, CharacterDraft, CharacterRaceAggregate, CharacterSkillReference } from "./models";

export type MagicFrameworkKind = "Sphere" | "Discipline" | "Resonance";
export const MAGIC_FRAMEWORK_PLURALS: Record<MagicFrameworkKind, string> = { Sphere: "Spheres", Discipline: "Disciplines", Resonance: "Resonances" };

const identityOf = (system: CharacterMagicSystem) =>
  SPELL_IDENTITY_BY_TRADITION[system === "Psyonics" ? "Psionics" : system === "Bardic Resonance" ? system : "Spellcraft/Talismanism/Faith"];

/** What a kind of magic calls its branches. */
const getMagicFrameworkKindOf = (system: CharacterMagicSystem): MagicFrameworkKind => identityOf(system).label;

/** Whether a Skill right under a magic Skill is a Sphere, a Discipline or a Resonance. */
export function getMagicFrameworkKind(skill: CharacterSkillReference, parent: CharacterSkillReference | null): MagicFrameworkKind | null {
  const system = parent && getCharacterMagicSystem(parent);
  if (!system) return null;
  const { label, tier } = identityOf(system);
  return tier === undefined || skill.tier === tier ? label : null;
}

export type MagicFrameworkCount = {
  kind: MagicFrameworkKind;
  /** The Skills that count. The same Sphere in two magic Skills counts once. */
  has: ReadonlySet<number>;
  /** Max Spheres for their Intelligence. It holds for Disciplines and Resonances too, each kind by itself. Null when the table has no number. */
  most: number | null;
  /** More than they can have, and not only because their Race gives them. */
  over: boolean;
};

/** By the owner's rulings of January 1, 2027: Character creation stops at Max Spheres, and so does learning with Experience. */
export function countMagicFrameworks(
  aggregate: Pick<CharacterAggregate, "skillCatalog" | "attributeReferenceCatalog">,
  draft: Pick<CharacterDraft, "skillAllocations"> & { attributes: Pick<CharacterDraft["attributes"], "INT"> },
  race: CharacterRaceAggregate | null,
): MagicFrameworkCount[] {
  const score = Math.min(100, Math.max(1, Math.floor(draft.attributes.INT)));
  const most = aggregate.attributeReferenceCatalog.find((row) => row.attributeKey === "INT" && row.score === score)?.maxSpheres ?? null;
  const skills = new Map(aggregate.skillCatalog.map((skill) => [skill.id, skill]));
  const allocations = new Map(draft.skillAllocations.map((allocation) => [allocation.draftId, allocation]));
  const has: Record<MagicFrameworkKind, Set<number>> = { Sphere: new Set(), Discipline: new Set(), Resonance: new Set() };
  const chosen = new Set<MagicFrameworkKind>();
  for (const { skillId, parentDraftId, points } of draft.skillAllocations) {
    const skill = skills.get(skillId), parent = parentDraftId === null ? undefined : allocations.get(parentDraftId);
    const kind = skill && parent ? getMagicFrameworkKind(skill, skills.get(parent.skillId) ?? null) : null;
    if (!kind || getEffectiveSkillPoints(points, race, skillId) <= 0) continue;
    has[kind].add(skillId);
    if (!getRacialSkillGrant(race, skillId).granted) chosen.add(kind);
  }
  return (Object.keys(has) as MagicFrameworkKind[]).map((kind) => ({ kind, has: has[kind], most, over: most !== null && has[kind].size > most && chosen.has(kind) }));
}

/** What someone would learn with Experience beyond Max Spheres. That waits until their Intelligence is higher.
 * What they have already, even when it is too many, stays and can grow. */
export function findNewFrameworksPastLimit(
  before: readonly MagicFrameworkCount[],
  after: readonly MagicFrameworkCount[],
  race: CharacterRaceAggregate | null,
): MagicFrameworkCount | null {
  return after.find(({ kind, has, most }) => most !== null && has.size > most &&
    [...has].some((skillId) => !getRacialSkillGrant(race, skillId).granted && !before.find((count) => count.kind === kind)?.has.has(skillId))) ?? null;
}

/** Why someone can't start this Skill: they have as many of its kind as their Intelligence allows. Null when they can. */
export function describeNoRoom(count: MagicFrameworkCount | null | undefined, skillId: number, intelligence: number): string | null {
  return count && count.most !== null && count.has.size >= count.most && !count.has.has(skillId) ? describeMagicFrameworkLimit(count, intelligence) : null;
}

/** "Spheres 1 of 2 · Disciplines 0 of 2", for the kinds their magic uses. Empty when there are none. */
export function describeMagicFrameworkCounts(counts: readonly MagicFrameworkCount[], systems: readonly CharacterMagicSystem[]): string {
  return counts.filter(({ kind, most, has }) => most !== null && (has.size > 0 || systems.some((system) => getMagicFrameworkKindOf(system) === kind)))
    .map(({ kind, has, most }) => `${MAGIC_FRAMEWORK_PLURALS[kind]} ${has.size} of ${most}`).join(" · ");
}

export function describeMagicFrameworkLimit({ kind, most }: Pick<MagicFrameworkCount, "kind" | "most">, intelligence: number): string {
  return `Intelligence ${intelligence} allows ${most === 0 ? "no" : most} ${most === 1 ? kind : MAGIC_FRAMEWORK_PLURALS[kind]}.`;
}
