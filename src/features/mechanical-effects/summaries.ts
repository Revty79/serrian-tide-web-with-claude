import { inSuccesses, MODIFIER_ROLL_TARGETS, type MechanicalEffect, type ModifierApplyEffect, type ModifierRollTarget } from "./models";

function formatAmount(amount: number): string {
  return String(amount);
}

/** What a bonus or penalty changes, in words for the table: "+10% · attack rolls", "−2 STR", "+3 Initiative". */
export function modifierChange({ channel, targetKey, amount }: Pick<ModifierApplyEffect, "channel" | "targetKey" | "amount">, skillName?: string): string {
  const signed = amount > 0 ? `+${amount}` : `−${Math.abs(amount)}`;
  if (inSuccesses({ channel, targetKey })) return `${signed} ${Math.abs(amount) === 1 ? "success" : "successes"} · ${MODIFIER_ROLL_TARGETS[targetKey.slice("successes:".length) as ModifierRollTarget].toLowerCase()}`;
  switch (channel) {
    case "roll": return `${signed}% · ${MODIFIER_ROLL_TARGETS[targetKey as ModifierRollTarget]?.toLowerCase() ?? targetKey}`;
    case "skill": return `${signed}% · ${skillName ?? "one Skill"}`;
    case "attribute": return `${signed} ${targetKey}`;
    case "movement": return `${signed} ${targetKey.slice("movement:".length)} Movement`;
    case "initiative": return `${signed} Initiative`;
    case "soak": return `${signed} Soak`;
    case "damage": return `${signed} damage`;
  }
}

export function formatMechanicalEffectSummary(effect: MechanicalEffect): string {
  switch (effect.kind) {
    case "health.heal":
      return `${`Heal ${formatAmount(effect.amount)} · ${effect.scope === "full-body" ? "Full Body" : effect.scope === "area" ? "Area Applied" : `${effect.first ? `${effect.first} first` : "One part first"}, the rest moves on`}`}${effect.timing?.mode === "over-time" ? ` · ${effect.timing.applications}× ${effect.timing.frequency}` : ""}`;
    case "health.damage":
      return `Deal ${formatAmount(effect.amount)}${effect.damageType ? ` ${effect.damageType}` : ""} Damage · ${effect.application === "localized" ? "Localized" : effect.application === "area" ? "Area Applied" : "Full Body"}${effect.timing?.mode === "over-time" ? ` · ${effect.timing.applications}× ${effect.timing.frequency}` : ""}`;
    case "condition.apply":
      return `Apply Condition · ${effect.name.trim()}`;
    case "modifier.apply":
      return `${effect.label.trim()} · ${modifierChange(effect)}`;
    case "manual":
      return `Manual · ${effect.title.trim()}`;
  }
}
