import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import list from "../../../data/spells/growth.json";
import { applyProgressiveChanges, cloneProgressiveStructure, progressiveStructureFromSpell } from "./engine/progressiveSpell";
import { fingerprint } from "./fingerprint";
import { PRACTITIONER_LEVELS } from "./models/rules";
import type { ProgressiveChange, ProgressiveSpellStructure, SpellContainer, SpellDocument } from "./models/spell";

// The owner's text says these Spells get stronger with the caster, at the same cost. The import kept only the sentences.
// These are the same sentences as changes that the calculator and the table can use, approved on December 31, 2026.
const changes = z.array(z.custom<ProgressiveChange>());
const growth = z.strictObject({ id: z.string(), name: z.string(),
  /** Every part the Spell must still have, so one that someone changed since is left alone. */
  was: z.array(z.strictObject({ part: z.string(), ruleId: z.string(), quantity: z.number(), affects: z.enum(["allies", "enemies"]).optional() })).min(1),
  /** How an earlier version of this list left the Spell, where this one goes on. */
  earlier: z.array(z.string()).optional(),
  /** What the Spell itself needs first, such as a part that the import left out, or one that belongs in another container.
   * It never touches the modifiers of the whole Spell. */
  base: changes.optional(),
  tiers: z.array(z.strictObject({ level: z.enum(PRACTITIONER_LEVELS), changes: changes.min(1) })).min(1) });
export type SpellGrowth = z.infer<typeof growth>;
export const spellGrowth = z.array(growth).parse(list);

const everyContainer = (containers: readonly SpellContainer[]): SpellContainer[] => containers.flatMap(entry => [entry, ...everyContainer(entry.children)]);
const everyEffect = (containers: readonly SpellContainer[]): SpellContainer["effects"] => everyContainer(containers).flatMap(({ effects }) => effects);
// Reading a saved Spell can add keys without a value.
const plain = (value: unknown, without?: string) => JSON.parse(JSON.stringify(value ?? null, (key, entry: unknown) => key === without ? undefined : entry)) as unknown;

/** The Spell as it is at its lowest level, and at each level after that. Null when a change no longer fits. */
function steps(spell: SpellDocument, { base = [], tiers }: SpellGrowth): ProgressiveSpellStructure[] | null {
  let structure = progressiveStructureFromSpell(spell);
  const found: ProgressiveSpellStructure[] = [];
  const first = base.flatMap((change): ProgressiveChange[] => {
    const at = change.kind === "add-effect" && everyContainer(spell.containers).find(({ effects }) => effects.some(({ id }) => id === change.effect.id))?.id;
    if (change.kind !== "add-effect" || !at) return [change];
    return at === change.containerId ? [{ ...change, kind: "set-effect" }] : [{ kind: "remove-effect", containerId: at, effectId: change.effect.id }, change];
  });
  for (const [level, step] of [["Apprentice", first] as const, ...tiers.map(tier => [tier.level, tier.changes] as const)]) {
    const applied = applyProgressiveChanges(structure, step, level);
    if (applied.issues.length) return null;
    found.push(cloneProgressiveStructure(structure = applied.structure));
  }
  return found;
}

/** "waiting" can be given its levels, "done" has them, and "changed" is left alone. */
export function growthState(spell: SpellDocument, entry: SpellGrowth): "waiting" | "done" | "changed" {
  if (spell.id !== entry.id) return "changed";
  if (entry.earlier?.includes(fingerprint(spell))) return steps(spell, entry) ? "waiting" : "changed";
  const { milestones } = spell.progressive, saved = everyEffect(spell.containers), does = "runtimeApplication";
  const grown = (without?: string) => milestones.every(({ level, changes: has }) => isDeepStrictEqual(plain(has, without), plain(entry.tiers.find(tier => tier.level === level)?.changes ?? [], without)));
  const first = (entry.base ?? []).flatMap(change => "effect" in change ? [change.effect] : []), part = (id: string) => saved.find(effect => effect.id === id);
  if (grown() && first.every(({ id, runtimeApplication }) => !runtimeApplication || part(id)?.runtimeApplication)) return "done";
  // An earlier version of the list gave the levels, but not what each bonus does in a fight.
  if (grown(does) && !JSON.stringify([saved, milestones]).includes(`"${does}"`) && first.every(effect => isDeepStrictEqual(plain(part(effect.id)), plain(effect, does)))) return steps(spell, entry) ? "waiting" : "changed";
  const same = saved.length === entry.was.length && entry.was.every(({ part, ruleId, quantity, affects }) => saved.some(effect => effect.id === part && effect.ruleId === ruleId && effect.quantity === quantity && effect.affects === affects));
  return same && milestones.every(({ changes: has }) => !has.length) && steps(spell, entry) ? "waiting" : "changed";
}

export function giveGrowth(spell: SpellDocument, entry: SpellGrowth): SpellDocument {
  const [first] = steps(spell, entry) ?? [];
  if (!first) throw new Error(`${spell.name} was changed.`);
  return { ...structuredClone(spell), containers: first.containers,
    progressive: { ...spell.progressive, milestones: spell.progressive.milestones.map(tier => ({ ...tier, changes: structuredClone(entry.tiers.find(({ level }) => level === tier.level)?.changes ?? []) })) } };
}
