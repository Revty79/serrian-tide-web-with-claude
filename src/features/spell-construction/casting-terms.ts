import type { ModifierSelection, SpellContainer, SpellDocument } from "./models/spell";

/** What four modifiers of a Spell mean when it is cast (the owner's rulings of January 1, 2027). Their price is in the Spell creator. */
export type CastingTerms = Readonly<{
  /** Each component the caster uses takes Mana off. None of them is needed to cast. */
  components?: Readonly<{ count: number; about?: string }>;
  /** The caster may let it wait before it goes off. */
  delayed?: true;
  /** When it fails, it strikes back at its caster. */
  backlash?: true;
  /** What around it can weaken or stop it. The G.O.D. decides what it does. */
  surroundings?: Readonly<{ about?: string }>;
}>;

type Scoped = Pick<SpellDocument, "modifiers"> & { containers: readonly SpellContainer[] };
const component = "component-requirement";

const everyModifier = ({ modifiers, containers }: Scoped): ModifierSelection[] => {
  const within = (container: SpellContainer): ModifierSelection[] => [...container.modifiers, ...container.children.flatMap(within)];
  return [...modifiers, ...containers.flatMap(within)];
};
const uses = ({ quantity }: ModifierSelection) => Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity)) : 0;

export function castingTerms(spell: Scoped): CastingTerms {
  const all = everyModifier(spell).filter((entry) => uses(entry) > 0);
  const part = (ruleId: string) => {
    const found = all.filter((entry) => entry.ruleId === ruleId), about = [...new Set(found.flatMap(({ description }) => description?.trim() || []))].join(" · ");
    return { count: found.reduce((sum, entry) => sum + uses(entry), 0), ...(about ? { about } : {}) };
  };
  const components = part(component), { count, ...surroundings } = part("environmental-dependency");
  return {
    ...(components.count ? { components } : {}),
    ...(part("release-delayed").count ? { delayed: true as const } : {}),
    ...(part("backlash-risk").count ? { backlash: true as const } : {}),
    ...(count ? { surroundings } : {}),
  };
}

/** The Spell as it is paid for when the caster uses only so many of its components. */
export function usingComponents(spell: SpellDocument, used: number): SpellDocument {
  const { count } = castingTerms(spell).components ?? { count: 0 };
  if (!Number.isSafeInteger(used) || used < 0 || used > count) throw new Error(count ? `Use up to ${count} ${count === 1 ? "component" : "components"}.` : "This Spell has no component.");
  let spare = count - used;
  if (!spare) return spell;
  const trim = (modifiers: ModifierSelection[]) => modifiers.flatMap((entry) => {
    const less = entry.ruleId === component ? Math.min(spare, uses(entry)) : 0;
    spare -= less;
    return !less ? [entry] : uses(entry) > less ? [{ ...entry, quantity: uses(entry) - less }] : [];
  });
  const within = (container: SpellContainer): SpellContainer => ({ ...container, modifiers: trim(container.modifiers), children: container.children.map(within) });
  return { ...spell, modifiers: trim(spell.modifiers), containers: spell.containers.map(within) };
}
