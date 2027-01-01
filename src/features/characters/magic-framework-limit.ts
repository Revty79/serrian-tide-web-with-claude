import { SPELL_IDENTITY_BY_TRADITION } from "@/features/spell-construction/data/spellIdentity";

import { getCharacterMagicSystem, getEffectiveSkillPoints, getRacialSkillGrant, type CharacterMagicSystem } from "./character-rules";
import type { CharacterAggregate, CharacterDraft, CharacterRaceAggregate, CharacterSkillReference } from "./models";

export type MagicFrameworkKind = "Sphere" | "Discipline" | "Resonance";
export const MAGIC_FRAMEWORK_PLURALS: Record<MagicFrameworkKind, string> = { Sphere: "Spheres", Discipline: "Disciplines", Resonance: "Resonances" };

const identityOf = (system: CharacterMagicSystem) =>
  SPELL_IDENTITY_BY_TRADITION[system === "Psyonics" ? "Psionics" : system === "Bardic Resonance" ? system : "Spellcraft/Talismanism/Faith"];

/** What a kind of magic calls its branches. */
export const getMagicFrameworkKindOf = (system: CharacterMagicSystem): MagicFrameworkKind => identityOf(system).label;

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

/** By the owner's rulings of January 1, 2027: Character creation stops at Max Spheres. */
export function countMagicFrameworks(
  aggregate: Pick<CharacterAggregate, "skillCatalog" | "attributeReferenceCatalog">,
  draft: Pick<CharacterDraft, "attributes" | "skillAllocations">,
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

export function describeMagicFrameworkLimit({ kind, most }: Pick<MagicFrameworkCount, "kind" | "most">, intelligence: number): string {
  return `Intelligence ${intelligence} allows ${most === 0 ? "no" : most} ${most === 1 ? kind : MAGIC_FRAMEWORK_PLURALS[kind]}.`;
}
