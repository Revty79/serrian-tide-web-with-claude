import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

const schema = source("src/db/tabletop-operations-schema.ts");
const rulingService = source("src/features/tabletop-operations/player-combat-ruling-service.ts");
const playerActions = source("src/app/realms/tabletop/player-combat-actions.ts");
const playerWorkspace = source("src/app/realms/tabletop/player-tabletop-workspace.tsx");
const rollService = source("src/features/tabletop-operations/roll-runtime-service.ts");
const legacyPlayerEncounterPage = source("src/app/realms/characters/[characterId]/encounter/page.tsx");

test("Pass 13 stores exact hierarchical idempotent Player ruling requests with append-only history", () => {
  for (const seam of [
    "campaignSessionPlayerRulingRequest",
    "campaignSessionPlayerRulingRequestEvent",
    "targetParticipantId",
    "sourceInstanceId",
    "frozenRequestJson",
    "idempotencyKey",
    "linkedDeclarationId",
    "linkedReactionId",
    "linkedFirearmAttackId",
  ]) assert.match(schema, new RegExp(seam));
  assert.match(rulingService, /lockPlayerCombatContextInTransaction/);
  assert.match(rulingService, /participantKind, "campaign-character"/);
  assert.match(rulingService, /requested exact Item instance is not owned/);
  assert.match(rulingService, /requested Spell source identity is invalid/);
  assert.match(rulingService, /requested exact Skill allocation is not owned/);
  assert.match(rulingService, /requested combat source kind is unsupported/);
  assert.match(rulingService, /Called Shot request requires an exact Encounter target/);
});

test("every Player combat mutation independently authenticates and locks exact ownership", () => {
  assert.match(playerActions, /const access = await requirePlayer\(\)/);
  assert.match(playerActions, /lockPlayerCombatContextInTransaction/);
  assert.match(playerActions, /authority: "player"/);
  assert.match(playerActions, /readCharacterEquipmentStateInTransaction/);
  assert.match(playerActions, /weapon\.initiativeCost/);
  assert.match(playerActions, /pg_advisory_xact_lock/);
  assert.match(playerActions, /parseActionDeclarationDraft\(draft\)\.sourcePayload\?\.submissionId/);
  assert.match(playerActions, /characterIds: \[\],[\s\S]*category/);
  assert.match(playerActions, /function automationBlocker/);
  assert.doesNotMatch(playerActions, /blockedReason: string/);
  assert.doesNotMatch(playerActions, /manualTarget:/);
  assert.doesNotMatch(playerActions, /godInitiativeCost:/);
  assert.doesNotMatch(playerActions, /manualGovernance:/);
  assert.match(playerActions, /request\.sourceInstanceId !== itemInstanceId \|\| request\.targetParticipantId !== targetParticipantId/);
});

test("Player combat reuses declarations, defenses, firearm runtime, Rolls, and one live console", () => {
  for (const seam of [
    "createActionDeclarationDraftInTransaction",
    "lockActionDeclarationInTransaction",
    "commitActionDeclarationInTransaction",
    "declareDefenseInterventionInTransaction",
    "recordDeclaredAttackRollInTransaction",
    "recordDeclaredResponseRollInTransaction",
    "resolveDeclaredDefensesIfReadyInTransaction",
    "startFirearmPreparationInTransaction",
    "declareFirearmAttackInTransaction",
    "fireFirearmAttackInTransaction",
    "publishTabletopInvalidationInTransaction",
  ]) assert.match(playerActions, new RegExp(seam));
  assert.match(playerWorkspace, /TabletopLiveRefresh mode="player"/);
  assert.doesNotMatch(playerWorkspace, /PlayerCombatConsole|PlayerCombatIntentButton/);
  assert.match(rollService, /actor\.characterId !== row\.rollerCharacterId && row\.visibility !== "table"/);
  assert.match(legacyPlayerEncounterPage, /redirect\("\/access"\)/);
  assert.doesNotMatch(legacyPlayerEncounterPage, /PlayerEncounterConsole|getPlayerEncounter/);
});

test("direct Creature targets remain exact Encounter participant identities", () => {
  assert.match(rulingService, /targetParticipantId/);
  assert.match(rulingService, /campaignSessionEncounterParticipant\.characterId/);
  assert.doesNotMatch(playerActions, /Math\.abs\([\s\S]*target/);
});
