import { z } from "zod";
import list from "../../../data/spells/sides.json";
import type { EffectSelection, SpellContainer, SpellDocument } from "./models/spell";

// The owner's text says which people in an area each part is for. The first import had nowhere to keep that. Only parts
// whose text is plain are on this list, and an administrator adds them with a button. The rest stay for everyone.
const reworded = z.strictObject({ was: z.string(), now: z.string() }).optional();
const sides = z.strictObject({ id: z.string(), name: z.string(),
  parts: z.array(z.strictObject({ part: z.string(), ruleId: z.string(), affects: z.enum(["allies", "enemies", "everyone"]), text: reworded })).min(1),
  /** The Spell's own text, where the owner decided that it reaches other people than it says. */
  text: reworded });
export type SpellSides = z.infer<typeof sides>;
export const spellSides = z.array(sides).parse(list);

const everyEffect = (containers: readonly SpellContainer[]): EffectSelection[] => containers.flatMap(entry => [...entry.effects, ...everyEffect(entry.children)]);

/** The parts on the list, as this Spell has them. Null when one is gone, has become something else, or has another side. */
export function sidedParts(spell: SpellDocument, { id, parts, text: own }: SpellSides) {
  const known = (saved: string | undefined, text: SpellSides["text"]) => !text || saved === text.was || saved === text.now;
  if (spell.id !== id || !known(spell.description, own)) return null;
  const saved = new Map(everyEffect(spell.containers).map(effect => [effect.id, effect]));
  const found = parts.flatMap(({ part, ruleId, affects, text }) => {
    const effect = saved.get(part);
    return effect?.ruleId === ruleId && (!effect.affects || effect.affects === affects) && known(effect.description, text) ? [{ effect, affects, text }] : [];
  });
  return found.length === parts.length ? found : null;
}
/** "waiting" can be given its sides, "done" has them, and "changed" is left alone. */
export function sidesState(spell: SpellDocument, entry: SpellSides): "waiting" | "done" | "changed" {
  const parts = sidedParts(spell, entry);
  const done = parts?.every(({ effect, affects, text }) => (effect.affects || affects === "everyone") && (!text || effect.description === text.now)) && (!entry.text || spell.description === entry.text.now);
  return !parts ? "changed" : done ? "done" : "waiting";
}
export function giveSides(spell: SpellDocument, entry: SpellSides): SpellDocument {
  const next = structuredClone(spell), parts = sidedParts(next, entry);
  if (!parts) throw new Error(`${spell.name} was changed.`);
  for (const { effect, affects, text } of parts) {
    if (affects !== "everyone") effect.affects = affects;
    if (text) effect.description = text.now;
  }
  if (entry.text) next.description = entry.text.now;
  return next;
}
