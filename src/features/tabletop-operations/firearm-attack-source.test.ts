import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

test("the firearm transaction reuses Rolls, defenses, Initiative, readiness, and Pass 8 plans", () => {
  const service = read("src/features/tabletop-operations/firearm-attack-service.ts");
  for (const seam of [
    "recordDeclaredAttackRollInTransaction",
    "resolveDeclaredDefensesIfReadyInTransaction",
    "commitActionDeclarationInTransaction",
    "campaignCharacterFirearmState",
    "campaignSessionEncounterEffectPlan",
    "campaignSessionEncounterEffect",
    "getHitLocationFromPercentile",
    "readActiveHealthInTransaction",
    "readCharacterEquipmentStateInTransaction",
  ]) assert.match(service, new RegExp(seam));
  assert.match(service, /fired-awaiting-timing/);
  assert.match(service, /roundsLoadedAfter === 0 \? null/);
  assert.match(service, /attack\.attackRollId !== null/);
  assert.match(service, /participantKind === "creature"/);
  assert.match(service, /defenseTotalSuccesses/);
  assert.match(service, /outcome\.comparison\?\.defenseTotalSuccesses/);
  assert.match(service, /defenderParticipantId/);
  assert.match(service, /defenseRollId/);
  assert.match(service, /defenseContributions\.flatMap/);
  assert.match(service, /firearm-called-automatic-dex/);
  assert.doesNotMatch(service, /Called Shot burst or sustained-fire damage requires a G\.O\.D\. ruling/);
  assert.doesNotMatch(service, /\.insert\(campaignSessionRoll\)/);
  assert.doesNotMatch(service, /lockActiveHealthInTransaction|persistPlannedMechanicalEffectInTransaction|Math\.random/);
});

test("Pass 10 accepts no browser-authored round count, damage, armor, soak, or consequence payload", () => {
  const service = read("src/features/tabletop-operations/firearm-attack-service.ts");
  assert.match(service, /planFirearmDelivery/);
  assert.match(service, /parseAuthoredBulletDamage/);
  assert.match(service, /resolveProtection/);
  assert.match(service, /calculateFirearmBulletDamage/);
});

test("Aim depends on structured range resolution, not legacy Range text", () => {
  const service = read("src/features/tabletop-operations/firearm-attack-service.ts");
  assert.doesNotMatch(service, /Aim applies only to an authored ranged attack/);
  assert.match(service, /resolveWeaponRange/);
  assert.match(service, /shortRangeDistance/);
  assert.match(service, /rangeDistance/);
});

test("ordinary ranged declarations cannot bypass missing structured range authoring", () => {
  const service = read("src/features/tabletop-operations/action-source-resolver-service.ts");
  assert.match(service, /requestedRangeMode/);
  assert.match(service, /row\.ammunitionItemId !== null/);
  assert.match(service, /resolveWeaponRange/);
  assert.match(service, /weaponAttackMode\(row\.rangeMode, requestedRangeMode/);
  assert.match(service, /rangeMode === "ranged"/);
});
