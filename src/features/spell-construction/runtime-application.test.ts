import assert from 'node:assert/strict';
import test from 'node:test';
import { adaptSpellToMechanicalEffects, spellEffectSourceMetadata } from './mechanical-effects-adapter';
import { createEmptySpell, createContainer, createModifierSelection } from './utilities/spellFactory';
import { parseSpellDocument } from './spellDocumentCodec';
import { calculateSpell } from './engine/calculateSpell';
import { resolveProgressiveSpellForLevel } from './engine/progressiveSpell';
import { STRUCTURED_RUNTIME_FAMILIES } from './runtime-application';
import { serrianTideRules } from './data/spellRules';
import { resolveSpellCombatRange } from './combat-range';
import { attachedMagicEffects } from '@/features/tabletop-operations/attached-magic-effects';
import type { EffectSelection } from './models/spell';

const runtime: NonNullable<EffectSelection['runtimeApplication']> = { harmful: true, durationSource: 'construction',
  effect: { kind: 'modifier.apply', label: 'Exact strength penalty', channel: 'attribute', targetKey: 'STR', amount: -2, duration: { kind: 'scene', value: null } } };
function document(ruleId = 'buff') { return { ...createEmptySpell(), frameworkSkillId: 1, sphere: 'Force', name: 'Explicit Magic',
  containers: [{ ...createContainer('target'), id: 'target', effects: [{ id: 'effect', ruleId, quantity: 1 } as EffectSelection],
    durations: [{ id: 'duration', ruleId: 'combat-step', quantity: 0 }] }] }; }

for (const rule of serrianTideRules.effects) test(`${rule.name}: explicit family boundary, no prose inference`, () => {
  const spell = document(rule.id);
  const original = calculateSpell(spell);
  const native = adaptSpellToMechanicalEffects(spell);
  assert.equal(native.valid, true);
  assert.equal(native.effects[0].definition.effect.kind, rule.id === 'damage' ? 'health.damage' : rule.id === 'healing' ? 'health.heal' : 'manual');
  spell.containers[0].effects[0].runtimeApplication = structuredClone(runtime);
  const adapted = adaptSpellToMechanicalEffects(spell);
  if (STRUCTURED_RUNTIME_FAMILIES.includes(rule.id)) {
    assert.equal(adapted.valid, true); assert.equal(adapted.effects[0].definition.effect.kind, 'modifier.apply');
    assert.deepEqual(calculateSpell(spell), original);
    assert.deepEqual(parseSpellDocument(JSON.stringify(spell)).containers[0].effects[0].runtimeApplication, runtime);
    assert.equal(spellEffectSourceMetadata(adapted.effects[0]).harmful, true);
  } else {
    assert.equal(adapted.valid, false); assert.throws(() => parseSpellDocument(spell), /runtime Condition/);
  }
});

for (const [rule, value, kind] of [['combat-step', 0, 'combat-steps'], ['combat-round', 0, 'combat-rounds'], ['lingering', 3, 'combat-steps']] as const) test(`exact ${rule} duration maps without calendar assumptions`, () => {
  const spell = document(); spell.containers[0].durations[0] = { id: 'duration', ruleId: rule, quantity: value };
  spell.containers[0].effects[0].runtimeApplication = structuredClone(runtime);
  const effect = adaptSpellToMechanicalEffects(spell).effects[0].definition.effect;
  assert.ok('duration' in effect); assert.deepEqual(effect.duration, { kind, value: value || 1 });
});
for (const duration of ['instantaneous', 'absent', 'ambiguous']) test(`${duration} runtime duration requires a visible ruling`, () => {
  const spell = document(); spell.containers[0].effects[0].runtimeApplication = structuredClone(runtime);
  if (duration === 'absent') spell.containers[0].durations = [];
  else if (duration === 'ambiguous') spell.containers[0].durations.push({ id: 'second', ruleId: 'combat-round', quantity: 0 });
  else spell.containers[0].durations[0].ruleId = duration;
  const effect = adaptSpellToMechanicalEffects(spell).effects[0].definition.effect;
  assert.equal(effect.kind, 'manual'); assert.match(JSON.stringify(effect), /Manual G.O.D./);
});
test('native Healing application is retained; a duration alone never invents periodic ticks', () => {
  const spell = document('healing'); spell.containers[0].effects[0].healingScope = 'area';
  assert.deepEqual(adaptSpellToMechanicalEffects(spell).effects[0].definition.effect, { kind: 'health.heal', scope: 'moves-on', amount: 1 });
});
test('progressive runtime replacement is deeply frozen and active Concentration changes original-base costs', () => {
  const spell = document('damage'); spell.containers[0].effects[0].quantity = 5;
  spell.modifiers = [createModifierSelection('progressive-spell'), { id: 'concentration', ruleId: 'concentration', quantity: 1 }];
  spell.progressive.enabled = true;
  spell.progressive.milestones.find(tier => tier.level === 'Novice')!.changes = [
    { kind: 'set-modifier', modifier: { id: 'concentration', ruleId: 'concentration', quantity: 2 } },
    { kind: 'set-effect', containerId: 'target', effect: { id: 'effect', ruleId: 'buff', quantity: 2, runtimeApplication: structuredClone(runtime) } },
  ];
  const original = calculateSpell(spell), resolved = resolveProgressiveSpellForLevel(spell, 'Novice');
  assert.equal(resolved.castingCalculation.totalMana, original.totalMana - 2);
  assert.equal(resolved.castingCalculation.castingTimeAdjustment, original.castingTimeAdjustment + 2);
  assert.equal(adaptSpellToMechanicalEffects(resolved.resolvedSpell).effects[0].definition.effect.kind, 'modifier.apply');
  resolved.resolvedSpell.containers[0].effects[0].runtimeApplication!.effect.duration = { kind: 'until-removed' };
  assert.deepEqual(resolveProgressiveSpellForLevel(spell, 'Novice').resolvedSpell.containers[0].effects[0].runtimeApplication, runtime);
});
for (const [range, maximum] of [['short', 30], ['medium', 60], ['long', 120]] as const) test(`${range} enforces its exact limit with G.O.D. evidence`, () => {
  const group = { rangeRuleId: range, kind: 'target' as const };
  assert.equal(resolveSpellCombatRange(group, { distanceFeet: maximum }, true).requiresRuling, false);
  assert.throws(() => resolveSpellCombatRange(group, { distanceFeet: maximum + 1 }, true), /limited/);
  assert.equal(resolveSpellCombatRange(group, { distanceFeet: 1 }, false).requiresRuling, true);
  assert.equal(resolveSpellCombatRange(group, undefined, true).requiresRuling, true);
});
for (const range of ['line-of-sight', 'touch', 'melee-reach']) test(`${range} never assumes visibility or position`, () => {
  const group = { rangeRuleId: range, kind: 'target' as const };
  assert.equal(resolveSpellCombatRange(group, undefined, true).requiresRuling, true);
  assert.equal(resolveSpellCombatRange(group, { confirmed: true }, false).requiresRuling, true);
  assert.equal(resolveSpellCombatRange(group, { confirmed: true }, true).requiresRuling, false);
});
test('attached owner targets never expand, and namespaces/type/scaling remain exact', () => {
  const spell = document('damage'); spell.containers[0].effects[0].damageType = 'Fire';
  spell.modifiers = [createModifierSelection('per-success-assignment')];
  const input = { document: spell, namespace: 'attack', actorId: 1, targets: [2], owner: 'attack' as const };
  const [effect] = attachedMagicEffects(input);
  assert.deepEqual(effect.targetParticipantIds, [2]); assert.equal(effect.key, 'attack:magic:effect');
  assert.equal(effect.scaling, 'per-success'); assert.equal(effect.instruction.damageType, 'Fire');
  assert.equal(effect.instruction.attachedMagicHit, true);
  assert.equal(attachedMagicEffects({ ...input, targets: [2, 3] })[0].effect?.kind, 'manual');
  spell.containers[0].rangeRuleId = 'self';
  assert.equal(attachedMagicEffects(input)[0].effect?.kind, 'manual');
});
const penalty = (targetKey: string): NonNullable<EffectSelection['runtimeApplication']>['effect'] => ({ kind: 'modifier.apply', label: 'Weak', channel: 'attribute', targetKey, amount: -2, duration: { kind: 'combat-steps', value: 1 } });
const givenBy = (spell: ReturnType<typeof document>) => adaptSpellToMechanicalEffects(spell).effects.map(({ definition: { effect } }) => 'duration' in effect ? effect.duration : effect.kind);
test('one part can do several things, each for the same people and the same time', () => {
  const spell = document('debuff'); spell.containers[0].effects[0].affects = 'enemies';
  spell.containers[0].effects[0].runtimeApplication = { effect: penalty('STR'), also: [penalty('DEX')], harmful: true, durationSource: 'construction' };
  const before = calculateSpell(document('debuff')).baseSpellManaCost, saved = parseSpellDocument(JSON.stringify(spell));
  const { effects, valid } = adaptSpellToMechanicalEffects(saved);
  assert.ok(valid); assert.equal(calculateSpell(saved).baseSpellManaCost, before);
  assert.deepEqual(effects.map(({ spellEffectId, affects, harmful, definition: { effect } }) => [spellEffectId, affects, harmful, 'targetKey' in effect && effect.targetKey]), [['effect', 'enemies', true, 'STR'], ['effect/2', 'enemies', true, 'DEX']]);
  assert.throws(() => parseSpellDocument({ ...saved, containers: [{ ...saved.containers[0], effects: [{ ...saved.containers[0].effects[0], runtimeApplication: { ...saved.containers[0].effects[0].runtimeApplication, also: [{ kind: 'health.damage', amount: 5, application: 'localized' }] } }] }] }), /Condition or Modifier/);
});
test('a bonus stays the same for every success when the Spell says so, and damage still counts each one', () => {
  const spell = document(); spell.modifiers = [createModifierSelection('per-success-assignment')];
  spell.containers[0].effects[0].runtimeApplication = { ...structuredClone(runtime), scaling: 'fixed' };
  spell.containers[0].effects.push({ id: 'hurt', ruleId: 'damage', quantity: 1 });
  assert.deepEqual(adaptSpellToMechanicalEffects(parseSpellDocument(JSON.stringify(spell))).effects.map(({ scaling }) => scaling), ['fixed', 'per-success']);
});
test('Lingering comes after the Round, and adds to a Step', () => {
  const lasts = (...durations: [string, number][]) => {
    const spell = document(); spell.containers[0].effects[0].runtimeApplication = structuredClone(runtime);
    spell.containers[0].durations = durations.map(([ruleId, quantity], index) => ({ id: `d${index}`, ruleId, quantity }));
    return givenBy(spell)[0];
  };
  assert.deepEqual(lasts(['combat-round', 0], ['lingering', 2]), { kind: 'combat-rounds', value: 1, linger: 2 });
  assert.deepEqual(lasts(['combat-step', 0], ['lingering', 2]), { kind: 'combat-steps', value: 3 });
  assert.deepEqual(lasts(['instantaneous', 0], ['lingering', 2]), { kind: 'combat-steps', value: 2 });
  assert.equal(lasts(['instantaneous', 0]), 'manual');
});
test('a part without a duration lasts as long as the rest of the Spell, when that is clear', () => {
  const spell = document(); spell.containers[0].effects[0].runtimeApplication = structuredClone(runtime); spell.containers[0].durations = [];
  const other = { ...createContainer('target'), id: 'other', effects: [], durations: [{ id: 'd', ruleId: 'combat-round', quantity: 0 }] };
  const two = { ...spell, containers: [spell.containers[0], other] };
  assert.deepEqual(givenBy(two as typeof spell), [{ kind: 'combat-rounds', value: 1 }]);
  const three = { ...two, containers: [...two.containers, { ...other, id: 'third', durations: [{ id: 'e', ruleId: 'combat-step', quantity: 0 }] }] };
  assert.deepEqual(givenBy(three as typeof spell), ['manual']);
});
