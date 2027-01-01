/** For whatever only the live fight on the map may change. */
export const fightOnlyMessage = "This belongs to a fight. Use the fight's own controls on the Map.";

export function assertNoncombatEncounterType(encounterType: string): void {
  if (encounterType === "combat") throw new Error(fightOnlyMessage);
}

export function assertNoncombatRollRequest(input: {
  purposeKind?: unknown;
  pendingActionId?: unknown;
  reactionId?: unknown;
}): void {
  if (input.purposeKind === "attack" || input.purposeKind === "defense"
    || input.pendingActionId != null || input.reactionId != null) throw new Error(fightOnlyMessage);
}
