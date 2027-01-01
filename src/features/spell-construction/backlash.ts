import { MECHANICAL_EFFECT_SCHEMA_VERSION, type MechanicalEffectSource } from "@/features/mechanical-effects";
import type { AdaptedSpellMechanicalEffect } from "./mechanical-effects-adapter";

/** What a Spell with Backlash Risk does to its caster when it fails (the owner's ruling of January 1, 2027): each
 * damage it was meant to cause, once, as with one success. Without any damage, the G.O.D. decides. */
export function backlashOf({ source, effects }: { source: MechanicalEffectSource; effects: readonly AdaptedSpellMechanicalEffect[] }): AdaptedSpellMechanicalEffect[] {
  const damage = effects.flatMap((entry) => entry.definition.effect.kind === "health.damage"
    ? [{ ...entry, scaling: "fixed" as const, affects: undefined, eachRound: undefined }] : []);
  return damage.length ? damage : [{ spellEffectId: "backlash", ruleId: "backlash-risk", containerId: "", containerPath: [], scaling: "fixed",
    definition: { schemaVersion: MECHANICAL_EFFECT_SCHEMA_VERSION, source, effect: { kind: "manual", title: "Backlash",
      description: "The Spell failed and strikes back at its caster. The G.O.D. decides what it does: their Mana may be gone, or they may pass out." } } }];
}
