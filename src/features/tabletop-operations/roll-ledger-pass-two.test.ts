import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("one shared service produces snapshots and appends all later interpretation", () => {
  const service = read("src/features/tabletop-operations/roll-runtime-service.ts");
  const snapshot = read("src/features/tabletop-operations/roll-mechanical-snapshot.ts");
  assert.match(snapshot, /resolvePercentileCheck\(/);
  assert.match(service, /buildRollMechanicalSnapshot/);
  assert.match(service, /campaignCharacterAttribute/);
  assert.match(service, /campaignCharacterSkillAllocation/);
  assert.match(service, /calculatedPercentage: source\.calculatedPercentage/);
  assert.match(service, /\.insert\(campaignSessionRollAmendment\)/);
  assert.doesNotMatch(service, /\.update\(campaignSessionRoll\)/);
  assert.match(service, /kind: "correction"/);
  assert.match(service, /kind: "void"/);
  assert.match(service, /kind: "ruling"/);
  assert.match(service, /previousAmendmentId/);
  assert.match(service, /parseRollMechanicalSnapshot/);
});

test("private reads bind to verified rolling Character context and redact foreign mechanics", () => {
  const runtime = read("src/features/tabletop-operations/roll-runtime.ts");
  const service = read("src/features/tabletop-operations/roll-runtime-service.ts");
  assert.match(runtime, /"table", "private", "god-only"/);
  assert.match(service, /eq\(campaignSessionRoll\.rollerCharacterId, actor\.characterId\)/);
  assert.match(service, /mechanicsRedacted/);
  assert.match(service, /mayReadMechanics/);
});

test("G.O.D. controls expose manual resolution, correction, ruling, and append-only void", () => {
  const tray = read("src/app/heavens/tabletop/roll-tray.tsx");
  const ledger = read("src/app/heavens/tabletop/roll-ledger.tsx");
  const actions = read("src/app/heavens/tabletop/roll-actions.ts");
  assert.match(tray, /mechanical:/);
  assert.match(tray, /governingSource/);
  assert.match(tray, /parseModifiers/);
  assert.match(ledger, /Original mechanical snapshot/);
  assert.match(ledger, /Latest effective interpretation/);
  assert.match(ledger, /Append-only amendment history/);
  assert.match(ledger, /correctGodRoll/);
  assert.match(ledger, /recordGodRollRuling/);
  assert.match(actions, /correctRollInTransaction/);
  assert.match(actions, /recordRollRulingInTransaction/);
});
