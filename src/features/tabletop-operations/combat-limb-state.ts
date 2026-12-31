import { combatObject as object } from "./combat-condition-state";

export type CombatLimbCondition = {
  poolKey: string;
  name: string;
  /** Null when no single attack did it, such as poison or a trap. */
  sourceEffectId: number | null;
  incapacitatedAt: string;
  recoveredAt?: string;
};

export function combatLimbConditions(local: unknown): CombatLimbCondition[] {
  const entries = object(local).limbConditions;
  return Array.isArray(entries) ? entries.filter((entry): entry is CombatLimbCondition => {
    const row = object(entry);
    return typeof row.poolKey === "string" && typeof row.name === "string"
      && (row.sourceEffectId === null || Number.isSafeInteger(row.sourceEffectId)) && typeof row.incapacitatedAt === "string";
  }) : [];
}
