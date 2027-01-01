import { resolveCharacterSkillLineageSelection, type CharacterSkillLineageInput, type CharacterSkillLineageResolvedSelection } from "@/features/items/character-weapon-governance";
import type { SpellCastingSystem, SpellDocument } from "@/features/spell-construction/models/spell";
import { getCastingSystemForAllocation } from "./character-spell-casting";

/** What someone rolls to cast a Spell. One without a Skill of its own counts as a tier 3 Skill they haven't learned (the
 * owner, January 1, 2027), so like any other it goes back to its Sphere, Discipline or Resonance, and then to the Skill of
 * that magic. Null when they have none of them. */
export function resolveSpellRoll(input: CharacterSkillLineageInput, { allocationId, spell, system }: Readonly<{
  allocationId?: number | null; spell: Pick<SpellDocument, "frameworkSkillId">; system: SpellCastingSystem;
}>): CharacterSkillLineageResolvedSelection | null {
  const roll = (id: number) => resolveCharacterSkillLineageSelection(input, { kind: "skill", allocationId: id });
  if (allocationId) return roll(allocationId);
  const owned = input.allocations.filter(({ id }) => getCastingSystemForAllocation({ skillAllocations: input.allocations, skillCatalog: input.skillCatalog }, id) === system);
  const best = (from: typeof owned) => from.flatMap(({ id }) => roll(id) ?? []).sort((a, b) => a.source.originalTarget - b.source.originalTarget)[0];
  return best(owned.filter(({ skillId }) => skillId === spell.frameworkSkillId)) ?? best(owned.filter(({ parentAllocationId }) => parentAllocationId === null)) ?? null;
}
