import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import list from "../../../data/spells/amounts.json";
import bonuses from "../../../data/spells/bonuses.json";
import { fingerprint } from "./fingerprint";
import { PRACTITIONER_LEVELS } from "./models/rules";
import type { EffectSelection, ProgressiveChange, SpellContainer, SpellDocument } from "./models/spell";

// The first import couldn't read some amounts on the owner's Spell sheet and used 1. These are the amounts, kinds and
// people the owner's own text gives, agreed on December 31, 2026. Each change names the part it is for and what must
// still be there, so a Spell that someone has changed since is left alone.
const amount = z.strictObject({ ruleId: z.enum(["damage", "healing", "transfer-life-force", "buff", "debuff", "accelerate-hasten", "decelerate-slow", "transform-alter", "illusion-mask", "reveal-detect"]), quantity: z.number().int().min(1) });
const correction = z.strictObject({
  id: z.string(), name: z.string(),
  parts: z.array(z.strictObject({
    /** A new part goes into the container that `in` names, or beside the part before it. */
    part: z.string(), was: amount.nullable(), in: z.string().optional(),
    now: amount.extend({ description: z.string(), damageType: z.string().optional(), damageApplication: z.enum(["weapon-hits", "later"]).optional(), affects: z.enum(["allies", "enemies"]).optional(),
      /** What the part does by itself at the table. */
      runtimeApplication: z.custom<EffectSelection["runtimeApplication"]>().optional() }).nullable(),
  })),
  /** What the whole Spell needs besides its parts. */
  modifiers: z.array(z.strictObject({ ruleId: z.enum(["exclude-target"]), quantity: z.number().int().min(1) })).optional(),
  /** How long the Spell lingers. */
  lingering: z.strictObject({ was: z.number().int(), now: z.number().int() }).optional(),
  /** How an earlier version of this list, or the owner before the list was there, left the Spell. This one goes on from it. */
  earlier: z.array(z.string()).optional(),
  /** More than five parts in an area need a container of their own inside it. */
  nested: z.strictObject({ id: z.string(), into: z.string() }).optional(),
  /** The import made up a target to hold the damage. Its range and duration belong to the area. */
  fold: z.strictObject({ from: z.string(), into: z.string() }).optional(),
  /** Different damage for the first target and the others needs two groups of targets. */
  split: z.strictObject({ from: z.string(), into: z.string(), additionalTargets: z.number().int() }).optional(),
  /** What a Spell that grows gains at each level. The import kept only the sentence. */
  tiers: z.array(z.strictObject({ level: z.enum(PRACTITIONER_LEVELS), changes: z.array(z.custom<ProgressiveChange>()).min(1) })).optional(),
  /** The short text on the Spell, where it left the amounts out. */
  text: z.strictObject({ was: z.string(), now: z.string() }).optional(),
});
export type AmountCorrection = z.infer<typeof correction>;
export const amountCorrections = z.array(correction).parse(list);
/** The same for bonuses and penalties, with what each one does at the table. The import kept +5% as 5, and the game counts
 *  5% for each, so it gave +25%. It gave many others only 1, and it told the table nothing. */
export const bonusCorrections = z.array(correction).parse(bonuses);

const everyContainer = (containers: readonly SpellContainer[]): SpellContainer[] => containers.flatMap(entry => [entry, ...everyContainer(entry.children)]);
const everyPart = (spell: SpellDocument) => new Map(everyContainer(spell.containers).flatMap(entry => entry.effects).map(effect => [effect.id, effect]));
const lingeringOf = (spell: SpellDocument) => everyContainer(spell.containers).flatMap(({ durations }) => durations).find(({ ruleId }) => ruleId === "lingering");

// Reading a saved Spell can add keys without a value.
const plain = (value: unknown) => JSON.parse(JSON.stringify(value ?? null)) as unknown;

/** "waiting" can be corrected, "done" already is, and "changed" is neither. */
export function amountState(spell: SpellDocument, { id, parts, modifiers = [], lingering, earlier, nested, fold, split, tiers = [], text }: AmountCorrection): "waiting" | "done" | "changed" {
  const saved = everyPart(spell);
  const is = (part: string, expected: Partial<EffectSelection> | null) => {
    const found = saved.get(part);
    return expected && found ? (Object.keys(expected) as (keyof EffectSelection)[]).every(key => isDeepStrictEqual(plain(found[key]), plain(expected[key]))) : !expected && !found;
  };
  const grows = (expected: (tier: typeof tiers[number]) => ProgressiveChange[]) => tiers.every(tier => isDeepStrictEqual(plain(spell.progressive.milestones.find(({ level }) => level === tier.level)?.changes), plain(expected(tier))));
  const lingers = (steps?: number) => !lingering || lingeringOf(spell)?.quantity === steps;
  const has = (modifier: string) => spell.modifiers.find(({ ruleId }) => ruleId === modifier)?.quantity;
  if (spell.id !== id) return "changed";
  if (earlier?.includes(fingerprint(spell))) return "waiting";
  const containers = new Set(everyContainer(spell.containers).map((entry) => entry.id)), folded = !fold || !containers.has(fold.from);
  if (folded && parts.every(({ part, now }) => is(part, now)) && modifiers.every(({ ruleId, quantity }) => has(ruleId) === quantity) && lingers(lingering?.now) && grows(({ changes }) => changes) && (!text || spell.description === text.now)) return "done";
  const needed = [...parts.flatMap((entry) => entry.in ?? []), ...(nested ? [nested.into] : []), ...(fold ? [fold.from, fold.into] : []), ...(split ? [split.from] : [])];
  if (needed.some((container) => container !== nested?.id && container !== split?.into && !containers.has(container))) return "changed";
  // An earlier version of the list gave the amount of a bonus, but not what it does.
  const untouched = ({ part, was, now }: AmountCorrection["parts"][number]) => {
    const found = saved.get(part);
    return !found?.damageType && !found?.damageApplication && !found?.runtimeApplication && (is(part, was) || Boolean(now?.runtimeApplication) && is(part, { ruleId: now!.ruleId, quantity: now!.quantity }));
  };
  return modifiers.every(({ ruleId }) => !has(ruleId)) && lingers(lingering?.was) && grows(() => []) && (!text || spell.description === text.was) && parts.every(untouched) ? "waiting" : "changed";
}

export function correctAmounts(spell: SpellDocument, { parts, modifiers = [], lingering, nested, fold, split, tiers = [], text }: AmountCorrection): SpellDocument {
  const next = structuredClone(spell);
  next.modifiers.push(...modifiers.map(({ ruleId, quantity }) => ({ id: `${spell.id}-${ruleId}`, ruleId, quantity })));
  if (text) next.description = text.now;
  for (const { level, changes } of tiers) next.progressive.milestones.find(tier => tier.level === level)!.changes = structuredClone(changes);
  const emptied = new Set<SpellContainer>();
  const container = (id: string) => {
    const found = everyContainer(next.containers).find(entry => entry.id === id);
    if (!found) throw new Error(`${spell.name} no longer has the part ${id}.`);
    return found;
  };
  if (lingering) lingeringOf(next)!.quantity = lingering.now;
  if (split) {
    const from = container(split.from), multiTarget = from.multiTarget;
    if (!multiTarget) throw new Error(`${spell.name} no longer has several targets.`);
    delete from.multiTarget;
    next.containers.splice(next.containers.indexOf(from) + 1, 0, { id: split.into, containerRuleId: "target", effects: [], modifiers: [], durations: [], children: [],
      multiTarget: { ...multiTarget, additionalTargets: split.additionalTargets } });
  }
  if (nested) container(nested.into).children.push({ id: nested.id, containerRuleId: "target", effects: [], modifiers: [], durations: [], children: [] });
  let beside: SpellContainer | undefined;
  for (const { part, now, in: into } of parts) {
    const from = everyContainer(next.containers).find(entry => entry.effects.some(effect => effect.id === part));
    const at = from?.effects.findIndex(effect => effect.id === part) ?? -1, affects = from?.effects[at].affects;
    if (from && (!now || into && into !== from.id)) {
      from.effects.splice(at, 1);
      if (!from.effects.length && !from.children.length && from.id !== fold?.from) emptied.add(from);
    }
    if (!now) continue;
    const effect: EffectSelection = { id: part, ...now, ...(affects ? { affects } : {}) };
    const to = into ? container(into) : from ?? beside;
    if (to && to === from) from.effects[at] = effect;
    else to?.effects.push(effect);
    beside = to;
  }
  // Nothing is left of a target whose only part moved.
  next.containers = next.containers.filter(entry => !emptied.has(entry) || entry.effects.length);
  if (fold) {
    const from = container(fold.from), into = container(fold.into);
    Object.assign(into, { rangeRuleId: from.rangeRuleId, rangeDescription: from.rangeDescription, durations: from.durations });
    next.containers = next.containers.filter(entry => entry !== from);
  }
  return next;
}
