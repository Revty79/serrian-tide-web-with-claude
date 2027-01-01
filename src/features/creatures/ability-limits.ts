import type { DerivedAbilityUseLimitDefinition } from "@/features/derived-abilities/models";

/** One time someone began a limited ability. */
export type AbilityUse = Readonly<{ id: number; encounter: number; scene: number; round: number }>;
type Limit = Pick<DerivedAbilityUseLimitDefinition, "maximumUses" | "refreshScope" | "refreshKey">;

const often = (times: number) => times === 1 ? "once" : times === 2 ? "twice" : `${times} times`;
const counted = (limit: Limit, uses: readonly AbilityUse[], now: Omit<AbilityUse, "id">) => uses.filter((use) =>
  limit.refreshScope === "round" ? use.encounter === now.encounter && use.round === now.round
    : limit.refreshScope === "encounter" ? use.encounter === now.encounter
      : limit.refreshScope === "scene" ? use.scene === now.scene : true).length;

export function describeLimit({ maximumUses, refreshScope, refreshKey }: Limit): string {
  const times = often(maximumUses);
  switch (refreshScope) {
    case "round": return `${times} each Round`;
    case "encounter": return `${times} in a fight`;
    case "scene": return `${times} in a Scene`;
    case "never": return `${times} in all`;
    case "manual": return `${times}, until the G.O.D. gives it back`;
    case "event": return `${times}, until ${refreshKey || "something the G.O.D. names"}`;
  }
}

/** How often someone can still use an ability. Every one of its limits counts, and the tightest decides. */
export function usesLeft(limits: readonly Limit[], uses: readonly AbilityUse[], now: Omit<AbilityUse, "id">) {
  return limits.map((limit) => ({ left: Math.max(0, limit.maximumUses - counted(limit, uses, now)), rule: describeLimit(limit) }))
    .sort((a, b) => a.left - b.left).at(0);
}
