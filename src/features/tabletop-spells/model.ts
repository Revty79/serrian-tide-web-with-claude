import type { RawCastingCircumstanceId } from "@/features/spell-construction/data/rawCastingRules";
import type { PractitionerLevel } from "@/features/spell-construction/models/rules";
import type { SpellCastingSystem, SpellDocument, Tradition } from "@/features/spell-construction/models/spell";

export const traditionOf = (system: SpellCastingSystem): Tradition => system === "Psyonics" ? "Psionics" : system === "Bardic Resonance" ? system : "Spellcraft/Talismanism/Faith";

/** "catalog:4" is a Spell that is a Skill of this Character, and "personal:4" one from their Spellbook. */
export type KnownSpell = { key: string; system: SpellCastingSystem; level: PractitionerLevel; spell: SpellDocument };
/** A Sphere, Discipline or Resonance, and the systems in which this Character has it. */
export type SpellFramework = { id: number; name: string; has: SpellCastingSystem[] };
export type MagicOfCharacter = {
  system: SpellCastingSystem; level: PractitionerLevel; mana: number; maximum: number; frameworks: SpellFramework[];
  /** The most Spheres someone can have, by their Intelligence (Max Spheres). Disciplines and Resonances count the same way,
   * each kind by itself. Null when the rules give no number. */
  most: number | null;
};
/** What a new Spell of this Sphere, Discipline or Resonance costs them more for. */
export function circumstanceOf({ system, frameworks, most }: MagicOfCharacter, framework: SpellFramework): RawCastingCircumstanceId {
  if (framework.has.includes(system)) return "have-framework";
  return most !== null && frameworks.filter(({ has }) => has.length).length >= most ? "no-open-framework-slot" : "no-framework";
}
export type ReadySpell = {
  id: number; from: string | null; spell: SpellDocument; circumstance: RawCastingCircumstanceId;
  mana: number; initiative: number; seconds: number;
  /** The Skill they roll. When nothing they have fits, the G.O.D. says what to roll. */
  rolls: string | null;
  /** Something in it only happens when the G.O.D. says how, so a Player asks for it outside a fight. */
  asks: boolean;
};
export type SpellTable = {
  character: { id: number; name: string }; fighting: boolean;
  magic: MagicOfCharacter[]; known: KnownSpell[]; ready: ReadySpell | null;
};
export type NewTableSpell = { characterId: number; from: string | null; spell: SpellDocument };
