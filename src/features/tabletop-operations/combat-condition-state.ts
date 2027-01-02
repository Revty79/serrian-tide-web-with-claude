/** Mechanical participation is distinct from voluntary departure and XP history. */
export type CombatConditionState = {
  status: "able" | "dead" | "incapacitated" | "defeated";
  reason: string;
  revision: number;
};
export const combatObject = (value: unknown): Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
export type CombatBlocker = { key: string; status: "dead" | "incapacitated" | "defeated"; reason: string;
  conditionId?: number; evidence?: Record<string, unknown>; resolvedAt?: string; resolution?: string };
export function combatBlockers(local: unknown): CombatBlocker[] {
  const record = combatObject(local), condition = combatObject(record.combatCondition);
  if (Array.isArray(condition.blockers)) return condition.blockers as CombatBlocker[];
  const status = condition.status;
  if (status === "able") return [];
  if (status === "dead" || status === "incapacitated" || record.defeat) return [{ key: "retained-condition", status: status === "dead" || status === "incapacitated" ? status : "defeated",
    reason: String(condition.reason ?? combatObject(record.defeat).reason ?? "Retained defeat needs an explicit ruling."),
    conditionId: typeof condition.conditionId === "number" ? condition.conditionId : undefined, evidence: combatObject(condition.evidence) }];
  return [];
}

export function combatConditionState(local: unknown): CombatConditionState {
  const record = combatObject(local), condition = combatObject(record.combatCondition);
  const status = condition.status;
  if (status === "able" || status === "dead" || status === "incapacitated" || status === "defeated") return {
    status, reason: typeof condition.reason === "string" ? condition.reason : "",
    revision: typeof condition.revision === "number" ? condition.revision : 0,
  };
  // Retained defeat evidence did not distinguish death from incapacity. Keep
  // that uncertainty explicit, and do not silently reactivate old defeats.
  return { status: record.defeat ? "defeated" : "able", revision: 0,
    reason: record.defeat ? String(combatObject(record.defeat).reason ?? "Recorded defeat requires a specific G.O.D. recovery ruling.") : "" };
}

export type BorrowedLife = { effectId: number; conditionId: number; spell: string; status: "active" | "ended" | "settled";
  /** How much total Health the Spell gave them. It is gone when the Spell ends, and what was healed meanwhile stays. */
  lent?: number };
/** Spells that brought them back for a while. "ended" is until their wounds have been looked at once more. */
export function borrowedLives(local: unknown): BorrowedLife[] {
  const lives = combatObject(local).combatRevivals;
  return Array.isArray(lives) ? lives as BorrowedLife[] : [];
}
export const onBorrowedLife = (local: unknown) => borrowedLives(local).some(({ status }) => status === "active");

/** Nothing keeps them unconscious any more. Whether they wake is decided by a recovery roll or the G.O.D. */
export const recoveryDue = (blocker: CombatBlocker) => blocker.evidence?.rule === "recovery-due";
export function mayWake(local: unknown): boolean {
  const open = combatBlockers(local).filter((blocker) => !blocker.resolvedAt);
  return open.length > 0 && open.every(recoveryDue);
}

/** Whether the latest time they went down took away the Initiative they had left. */
export function lostInitiative(local: unknown): boolean {
  const history = combatObject(combatObject(local).combatCondition).history;
  let down = false;
  for (const entry of (Array.isArray(history) ? history.map(combatObject) : []).reverse()) {
    const request = combatObject(entry.request);
    if (!down && (request.status ?? entry.status) === "able") continue;
    down = true;
    if (request.initiativeTreatment === "zero") return true;
    if (combatObject(entry.previous).status === "able") return false;
  }
  return false;
}

export function combatConditionMessage(state: CombatConditionState): string | null {
  return state.status === "able" ? null : `${state.status === "dead" ? "Dead" : state.status === "incapacitated" ? "Incapacitated" : "Defeated"}: ${state.reason} Cannot act or defend until this condition is resolved.`;
}
