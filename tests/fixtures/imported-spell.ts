import { type AmountCorrection, amountCorrections } from "@/features/spell-construction/amount-corrections";
import type { SpellContainer } from "@/features/spell-construction/models/spell";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";
import { createEmptySpell } from "@/features/spell-construction/utilities/spellFactory";

export const named = (name: string) => amountCorrections.find(entry => entry.name === name)!;
const other = (container: string) => ({ id: `${container}-other`, ruleId: "reveal-detect", quantity: 1, description: "" });
/** A Spell as the import left it: a target that holds the parts, and an area where one is needed. */
export function imported({ id, name, parts, fold, split, text }: AmountCorrection) {
  const target: SpellContainer = { id: fold?.from ?? split?.from ?? "target", containerRuleId: "target", rangeRuleId: "long", modifiers: [], children: [],
    durations: [{ id: "round", ruleId: "combat-round", quantity: 0, description: "" }], ...(split ? { multiTarget: { ruleId: "multi-target", additionalTargets: 3 } } : {}),
    effects: [...parts.flatMap(({ part, was }) => was ? [{ id: part, ...was, description: "" }] : []), ...(fold ? [] : [other("target")])] };
  const areas = [...new Set([...parts.flatMap(part => part.in ?? []), ...(fold ? [fold.into] : [])])].filter(area => area !== split?.into)
    .map((area): SpellContainer => ({ id: area, containerRuleId: "aoe", modifiers: [], children: [], durations: [], effects: [other(area)] }));
  return parseSpellDocument({ ...createEmptySpell(), id, name, description: text?.was ?? "", containers: [target, ...areas] });
}
