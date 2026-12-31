import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

test("Called Check service freezes source mechanics and delegates immutable results to the Roll Runtime", () => {
  const service = read("src/features/tabletop-operations/called-check-service.ts");
  const rollService = read("src/features/tabletop-operations/roll-runtime-service.ts");
  for (const seam of [
    "loadCharacterSkillLineageInputInTransaction",
    "resolveCalledCheckSource",
    "recordFrozenRollInTransaction",
    "recordRollInTransaction",
    "parseRollGoverningSourceSnapshot",
    "responseIdempotencyKey",
    "parentRequestId",
    "publishTabletopInvalidationInTransaction",
  ]) assert.match(`${service}\n${read("src/app/heavens/tabletop/called-check-actions.ts")}`, new RegExp(seam));
  assert.match(rollService, /browser input never supplies the trusted snapshot/);
  assert.doesNotMatch(service, /Math\.random|applyDamage|applyCondition|advanceInitiative|narrativeConsequence/);
  assert.equal((service.match(/\.insert\(campaignSessionRoll\)/g) ?? []).length, 0);
});

test("authorization keeps issue, NPC, secret, cancellation, reroll, reveal, and ruling authority with the Campaign owner", () => {
  const service = read("src/features/tabletop-operations/called-check-service.ts");
  const godActions = read("src/app/heavens/tabletop/called-check-actions.ts");
  const playerActions = read("src/app/realms/characters/[characterId]/called-check-actions.ts");
  assert.match(service, /eq\(campaign\.createdByUserId, actorUserId\)/);
  assert.match(service, /eq\(userRole\.role, "god"\)/);
  assert.match(service, /eq\(userRole\.role, "player"\)/);
  assert.match(service, /eq\(campaignCharacter\.playerUserId, actorUserId\)/);
  assert.match(service, /batch\.visibility !== "god-only" && request\.recipientKind === "pc"/);
  assert.match(godActions, /requireGod\(\)/);
  assert.match(playerActions, /requirePlayer\(\)/);
  assert.doesNotMatch(playerActions, /issueCalledCheck|cancelCalledCheck|rerollCalledCheck|revealCalledCheck|ruleCalledCheck/);
});

test("G.O.D. and minimal Player surfaces expose the required workflow without global Skill authoring", () => {
  const god = read("src/app/heavens/tabletop/called-check-workspace.tsx");
  const tabletop = read("src/app/heavens/tabletop/tabletop-workspace.tsx");
  const player = read("src/app/realms/characters/[characterId]/player-called-check-panel.tsx");
  for (const phrase of [
    "Source type",
    "Canonical Skill endpoint and exact ancestry",
    "Recipient scope",
    "Purpose",
    "Instructions",
    "Visibility",
    "Issue Called Check",
    "Order Reroll",
    "Record Ruling",
    "Reveal to Recipient",
    "Complete audit history",
    "HIGH / LOW",
  ]) assert.match(god, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  for (const phrase of ["LIVE TABLE REQUESTS", "Frozen source", "Final target", "Raw Roll", "Call Low", "Call High", "Waiting for the G.O.D. Roll"]) {
    assert.match(player, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  }
  assert.doesNotMatch(god, /saveWeaponSkillGovernance|weaponSkillPathMapping|canonical authoring/i);
  assert.doesNotMatch(god, /<span>Roll method<\/span>/);
  assert.match(god, /<CalledRollControl/);
  assert.match(player, /<CalledRollControl/);
  assert.match(read("src/features/tabletop-operations/called-roll-control.tsx"), /<RollFields/);
  assert.doesNotMatch(player, /cancelCalledCheck|rerollCalledCheck|ruleCalledCheck|issueCalledCheck/);
  assert.match(tabletop, /<CalledCheckWorkspace\s+key=\{selectedSession\.id\}/);
  assert.doesNotMatch(tabletop, /key=\{`\$\{initialCalledChecks\.(?:batches|highLow)/);
});

test("Called Checks use the Heavens tabletop visual hierarchy and collapse cleanly on narrow screens", () => {
  const god = read("src/app/heavens/tabletop/called-check-workspace.tsx");
  const css = read("src/app/heavens/tabletop/tabletop.css");

  for (const className of [
    "called-check-pending-count",
    "called-check-compose--check",
    "called-check-compose--high-low",
    "called-check-submit",
    "is-danger",
    "is-ruling",
  ]) assert.match(god, new RegExp(`className=\\"[^\\"]*${className}`));

  for (const selector of [
    ".called-check-heading",
    ".called-check-compose::before",
    ".called-check-form-grid input:focus-visible",
    ".called-check-recipients input:focus-visible",
    ".called-check-attempt.is-resolved > header em",
    ".called-check-attempt.is-requires-god-ruling > header em",
  ]) assert.match(css, new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  assert.match(css, /@media\(max-width:620px\) \{[\s\S]*\.called-check-controls button \{ width: 100%; \}/);
});

test("secret live invalidations are G.O.D.-only and Player reads filter visibility before returning data", () => {
  const live = read("src/features/tabletop-operations/tabletop-live-events.ts");
  const actions = read("src/app/heavens/tabletop/called-check-actions.ts");
  const service = read("src/features/tabletop-operations/called-check-service.ts");
  assert.match(live, /audience === "god-only"/);
  assert.match(actions, /audience: characterIds\.length \? "all" : "god-only"/);
  assert.match(service, /batch\.visibility === "god-only"/);
  assert.match(service, /request\.revealedVisibility/);
  assert.match(service, /request\.visibility === "private" && request\.participantCharacterId === character\.characterId/);
});
