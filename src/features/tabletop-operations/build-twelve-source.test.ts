import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("Pass 8 uses one normalized source/effect plan bridge and restrictive persisted identity", () => {
  const schema = read("src/db/tabletop-operations-schema.ts");
  const bridge = read("src/features/tabletop-operations/action-effect-bridge.ts");
  const resolver = read("src/features/tabletop-operations/action-source-resolver-service.ts");
  const service = read("src/features/tabletop-operations/action-effect-plan-service.ts");
  for (const kind of ["weapon", "item", "spell", "derived-ability", "skill", "attribute", "creature-attack", "creature-ability", "no-roll", "manual"]) {
    assert.match(bridge, new RegExp(`"${kind}"`));
  }
  assert.match(schema, /campaign_session_encounter_effect_plan/);
  assert.match(schema, /campaign_session_encounter_effect_key_uq/);
  assert.match(schema, /onDelete\("restrict"\)/);
  assert.match(resolver, /loadCharacterSkillLineageInputInTransaction/);
  assert.match(resolver, /resolveCharacterSkillLineageSelection/);
  assert.match(service, /sourceDivergenceJson/);
});

test("every authored source resolver freezes an exact canonical identity", () => {
  const resolver = read("src/features/tabletop-operations/action-source-resolver-service.ts");
  for (const identity of [
    /weapon-profile:\$\{row\.profileId\};item:\$\{row\.canonicalId\}/,
    /item:\$\{row\.canonicalId\}/,
    /spell:\$\{preview\.plan\.source\.identity\};document:\$\{loaded\.spell\.id\}/,
    /derived-ability:\$\{ability\.id\}/,
    /skill-allocation:\$\{resolved\.source\.allocationId\}/,
    /attribute:\$\{resolved\.source\.attributeKey\}/,
    /creature-attack:\$\{sourceRef\}/,
    /creature-ability:\$\{ability\.canonicalId\}/,
    /\$\{kind\}:declaration:\$\{declarationId\}/,
  ]) {
    assert.match(resolver, identity);
  }
});

test("Pass 8 application reuses Active State and has an occurrence-local Creature branch", () => {
  const service = read("src/features/tabletop-operations/action-effect-plan-service.ts");
  assert.match(service, /persistPlannedMechanicalEffectInTransaction/);
  assert.match(service, /spendActiveManaInTransaction/);
  assert.match(service, /spendItemChargesInTransaction/);
  assert.match(service, /assertConsumableHasInactiveQuantityInTransaction/);
  assert.match(service, /reconcileItemPassiveEffectsInTransaction/);
  assert.match(service, /bindPersistedEffectDurationInTransaction/);
  assert.match(service, /applyDirectCreatureEffect/);
  assert.match(service, /targetParticipantId < 0/);
  assert.match(service, /addCreatureEffectInTransaction/);
  assert.match(read("src/features/tabletop-operations/creature-effects-service.ts"), /participantKind[\s\S]*\.set\(\{ localStateJson/);
  const directBranch = service.slice(service.indexOf("async function applyDirectCreatureEffect"), service.indexOf("async function applySupportedEffects"));
  assert.doesNotMatch(directBranch, /lockActiveHealthInTransaction|spendActiveManaInTransaction|persistPlannedMechanicalEffectInTransaction/);
});

test("persistent Creature NPC targets retain positive Character identity and shared Active State routing", () => {
  const service = read("src/features/tabletop-operations/action-effect-plan-service.ts");
  assert.match(service, /targetParticipantId < 0[\s\S]*applyDirectCreatureEffect[\s\S]*applyCharacterEffect/);
  assert.match(service, /campaignCharacter\.npcKind/);
  assert.match(service, /lockActiveHealthInTransaction\(tx, target\.id, target\.npcKind\)/);
});

test("ordinary attack wording matches consequence routing while firearms keep their separate pipeline", () => {
  const resolver = read("src/features/tabletop-operations/action-source-resolver-service.ts");
  const service = read("src/features/tabletop-operations/action-effect-plan-service.ts");
  for (const label of ["ordinary Weapon attacks", "Creature Attacks"]) {
    assert.ok(resolver.includes(`Supported numeric ${label} calculate damage for the resolved hit location`));
  }
  assert.match(resolver, /account for supported Armor\/Soak/);
  assert.match(resolver, /Health changes when the reviewed consequences are applied/);
  assert.match(resolver, /Unsupported damage, Called Shot locations, and narrative consequences require a G\.O\.D\. ruling/);
  assert.match(resolver, /firearms use their own attack controls/);
  assert.doesNotMatch(resolver, /rules are deferred|consequences remain deferred/);
  assert.match(service, /source\.kind === "weapon" \|\| source\.kind === "creature-attack"[\s\S]*locked\.weapon\?\.firingModeId == null && governingRoll[\s\S]*buildOrdinaryAttackConsequenceProposalInTransaction/);
  assert.match(service, /resolveIncomingEffectPlanInTransaction/);
  assert.doesNotMatch(service, /consumeAmmunition|calculateBurstDamage|applyArmorSoak|calledShotDexBonus/);
});
