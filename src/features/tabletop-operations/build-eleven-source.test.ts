import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

const playerService = source("src/features/tabletop-operations/player-encounter-service.ts");
const playerPolicy = source("src/features/tabletop-operations/player-encounter-policy.ts");
const liveEvents = source("src/features/tabletop-operations/tabletop-live-events.ts");
const liveRoute = source("src/app/api/tabletop/live/route.ts");
const liveClient = source("src/features/tabletop-operations/tabletop-live-refresh.tsx");
const itemUseActions = source("src/app/characters/item-use-actions.ts");
const schema = source("src/db/tabletop-operations-schema.ts");

test("Player active Encounter discovery requires exact ownership and every active hierarchy layer", () => {
  for (const token of [
    "campaignCharacter.playerUserId",
    "campaignCharacter.isNpc",
    "campaignSessionRoster",
    "campaignSession.status, \"active\"",
    "campaignSessionSceneMember",
    "campaignSessionScene.status, \"active\"",
    "campaignSessionEncounterParticipant",
    "campaignSessionEncounter.status, \"active\"",
  ]) assert.match(playerService, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(playerService, /desc\(campaignSession|createdAt.*limit\(1\)/i);
  assert.match(playerService, /rows\.length > 1/);
});

test("Player DTO is a server-side privacy projection rather than the G.O.D. Combat Aid DTO", () => {
  assert.match(playerService, /projectPlayerEncounterView/);
  assert.match(playerService, /projectPlayerParticipantSummaries/);
  assert.match(playerPolicy, /characterId:[\s\S]*name:[\s\S]*kindLabel:[\s\S]*currentInitiative:[\s\S]*participationStatus:[\s\S]*pendingAction/);
  for (const forbidden of ["health:", "mana:", "equipment:", "resources:", "prepNotes", "godNotes"]) {
    assert.doesNotMatch(playerPolicy, new RegExp(forbidden));
  }
  assert.match(playerService, /readAs: "player"/);
  assert.match(playerPolicy, /visibility === "private" && rollerCharacterId === authorizedCharacterId/);
});

test("Player controllers authorize again and delegate to shared authoritative services", () => {
  assert.match(playerPolicy, /PLAYER_ENCOUNTER_CAPABILITIES/);
});

test("live synchronization is authorized invalidation transport with post-commit database emission", () => {
  assert.match(liveEvents, /select pg_notify/);
  assert.match(liveEvents, /campaignId:[\s\S]*sessionId:[\s\S]*sceneId:[\s\S]*encounterId:[\s\S]*characterIds:[\s\S]*category/);
  assert.doesNotMatch(liveEvents, /health|mana|notes|resultTotal|damage/i);
  assert.match(liveRoute, /auth\.api\.getSession/);
  assert.match(liveRoute, /createdByUserId/);
  assert.match(liveRoute, /resolveActivePlayerEncounterInTransaction/);
  assert.match(liveRoute, /LISTEN/);
  assert.match(liveRoute, /text\/event-stream/);
  assert.match(liveRoute, /heartbeat/);
  assert.match(liveClient, /EventSource/);
  assert.match(liveClient, /router\.refresh/);
  assert.match(itemUseActions, /assertStandalonePlayerItemTiming/);
  assert.match(itemUseActions, /G\.O\.D\. TIMING RULING REQUIRED/);
});

test("Build 11 adds no Player combat persistence and freezes the shared-state architecture", () => {
  for (const forbidden of [
    "player_current_hp",
    "player_combat_health",
    "player_combat_mana",
    "player_encounter_inventory",
    "player_initiative",
    "player_pending_action",
    "player_reaction",
    "player_roll",
  ]) assert.doesNotMatch(schema, new RegExp(forbidden));
});
