import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { calculateSpell } from "./engine/calculateSpell";
import { resolveProgressiveSpellForLevel } from "./engine/progressiveSpell";
import { fingerprint } from "./fingerprint";
import { adaptSpellToMechanicalEffects } from "./mechanical-effects-adapter";
import { PRACTITIONER_LEVELS } from "./models/rules";
import { giveGrowth, growthState, spellGrowth } from "./spell-growth";
import { giveSides, sidesState, spellSides } from "./spell-sides";
import { analyzeSpellTargetGroups } from "./spell-target-groups";
import { parseSpellDocument } from "./spellDocumentCodec";

// The starter library has the same records as the owner's, with the amounts already right.
const { records } = JSON.parse(readFileSync("data/canon/source/serrian-tide-spell-seed.json", "utf8")) as { records: { spell: { id: string } }[] };
const starter = (id: string) => parseSpellDocument(JSON.stringify(records.find(({ spell }) => spell.id === id)!.spell));
function sided(id: string) {
  const spell = starter(id), entry = spellSides.find(side => side.id === id);
  return entry && sidesState(spell, entry) === "waiting" ? giveSides(spell, entry) : spell;
}
const growing = (name: string) => spellGrowth.find(entry => entry.name === name)!;
const grown = (name: string) => giveGrowth(sided(growing(name).id), growing(name));
/** At each level, what one kind of part gives: how much, to how many or in which shape, and to whom. */
const at = (name: string, rule: string) => PRACTITIONER_LEVELS.map(level => {
  const { resolvedSpell } = resolveProgressiveSpellForLevel(grown(name), level), { groups, groupByEffectId } = analyzeSpellTargetGroups(resolvedSpell, adaptSpellToMechanicalEffects(resolvedSpell).effects);
  const everyPart = (containers: typeof resolvedSpell.containers): typeof containers[number]["effects"] => containers.flatMap(entry => [...entry.effects, ...everyPart(entry.children)]);
  return everyPart(resolvedSpell.containers).filter(({ ruleId }) => ruleId === rule).map(({ id, quantity, affects }) => [quantity, groups.find(group => group.id === groupByEffectId.get(id))?.capacity ?? "area", affects ?? "everyone"]);
});

test("every Spell on the list grows without an error, at one cost, and only once", () => {
  assert.equal(spellGrowth.length, 33); assert.equal(new Set(spellGrowth.map(({ id }) => id)).size, 33);
  for (const entry of spellGrowth) {
    const before = sided(entry.id), untouched = structuredClone(before);
    assert.equal(growthState(before, entry), "waiting", entry.name);
    const after = parseSpellDocument(JSON.stringify(giveGrowth(before, entry)));
    assert.deepEqual(before, untouched); assert.equal(growthState(after, entry), "done", entry.name);
    const cost = calculateSpell(after).baseSpellManaCost;
    for (const level of PRACTITIONER_LEVELS) {
      const { validation, castingCalculation, resolvedSpell } = resolveProgressiveSpellForLevel(after, level);
      assert.deepEqual(validation.issues.filter(({ id, severity }) => severity === "ERROR" || id.startsWith("progressive-orphan")), [], `${entry.name}, ${level}`);
      assert.equal(castingCalculation.baseSpellManaCost, cost, `${entry.name}, ${level}`);
      assert.ok(adaptSpellToMechanicalEffects(resolvedSpell).valid);
    }
  }
});

test("what the text says for each level is what the Spell does", () => {
  assert.deepEqual(at("Flaming Dart", "damage"), [[[1, 1, "everyone"]], [[1, 1, "everyone"]], [[2, 3, "everyone"]], [[2, 5, "everyone"]], [[3, 7, "everyone"]]]);
  assert.deepEqual(at("Aqua Lash", "damage"), [[[1, 1, "everyone"]], [[2, 1, "everyone"]], [[2, 1, "everyone"]], [[2, 1, "everyone"], [2, 1, "everyone"]], [[3, 3, "everyone"], [2, 3, "everyone"]]]);
  assert.deepEqual(at("Mending Serenade", "healing"), [[[1, 1, "allies"]], [[2, "area", "allies"]], [[4, "area", "allies"]], [[4, "area", "allies"]], [[4, "area", "allies"]]]);
  // A step is 5%: +5% for three, +10% for everyone near, +15% further out.
  assert.deepEqual(at("Symphony of Devotion", "buff").map(([[quantity]]) => quantity), [1, 1, 2, 3, 3]);
  assert.deepEqual(at("Bond of Trust", "buff").map(([[quantity, people]]) => [quantity, people]), [[1, 2], [1, 3], [1, 3], [1, 3], [1, 3]]);
});

test("a Spell that got its levels from an earlier version of the list only gets what each bonus does", () => {
  const without = <T>(value: T) => JSON.parse(JSON.stringify(value, (key, entry: unknown) => key === "runtimeApplication" ? undefined : entry)) as T;
  let changed = 0;
  for (const entry of spellGrowth) {
    // These were put together in another way before. Their list says how it left them.
    if (entry.earlier) continue;
    const earlier = giveGrowth(sided(entry.id), without(entry)), now = giveGrowth(sided(entry.id), entry);
    if (growthState(earlier, entry) === "done") continue;
    changed++;
    assert.equal(growthState(earlier, entry), "waiting", entry.name);
    const same = (spell: typeof now) => JSON.parse(JSON.stringify([spell.containers, spell.progressive])) as unknown;
    assert.deepEqual(same(giveGrowth(earlier, entry)), same(now), entry.name);
    const own = structuredClone(earlier), part = (entry.base ?? []).flatMap(change => "effect" in change ? [change.effect.id] : [])[0];
    for (const { effects } of own.containers) for (const effect of effects) if (effect.id === part) { effect.quantity += 1; assert.equal(growthState(own, entry), "changed", entry.name); }
  }
  assert.ok(changed > 15, String(changed));
});

test("a Spell exactly as an earlier version of the list left it goes on from there", () => {
  const entry = growing("Revelry Unending"), before = sided(entry.id), beside = before.containers.find(({ containerRuleId }) => containerRuleId === "temporal-spatial")!;
  // The bonuses stood beside the area, so they reached one person.
  const base = entry.base!.flatMap(change => change.kind === "add-effect" ? [{ ...change, kind: "set-effect" as const, containerId: beside.id }] : []);
  const left = parseSpellDocument(JSON.stringify(giveGrowth(before, { ...entry, base, tiers: [{ level: "Grand Master", changes: [{ kind: "set-effect", containerId: beside.id, effect: base.at(-1)!.effect }] }] })));
  const list = { ...entry, earlier: [fingerprint(left)] }, same = (spell: typeof left) => JSON.parse(JSON.stringify([spell.containers, spell.progressive])) as unknown;
  assert.deepEqual([{ ...entry, earlier: undefined }, list].map(each => growthState(left, each)), ["changed", "waiting"]);
  assert.deepEqual(same(giveGrowth(left, list)), same(giveGrowth(before, entry))); assert.equal(growthState(giveGrowth(left, list), list), "done");
  left.containers[0].id = "own"; assert.equal(growthState(left, list), "changed");
});

test("what is for the allies or the enemies in an area reaches all of them at every level", () => {
  for (const name of ["Aria of Sacred Union", "Eternal Jubilee", "Revelry Unending", "Tempest Crown"]) {
    const levels = PRACTITIONER_LEVELS.map(level => {
      const { resolvedSpell } = resolveProgressiveSpellForLevel(grown(name), level), { effects } = adaptSpellToMechanicalEffects(resolvedSpell), { groups, groupByEffectId } = analyzeSpellTargetGroups(resolvedSpell, effects);
      return effects.filter(({ affects, definition: { effect } }) => affects && effect.kind !== "manual").map(({ spellEffectId }) => groups.find(({ id }) => id === groupByEffectId.get(spellEffectId))?.capacity);
    });
    assert.ok(levels[4].length, name); assert.deepEqual(levels[4].filter(people => people !== null), [], name);
  }
});

test("what a bonus does grows with the caster too", () => {
  const does = (name: string) => PRACTITIONER_LEVELS.map(level => adaptSpellToMechanicalEffects(resolveProgressiveSpellForLevel(grown(name), level).resolvedSpell).effects.flatMap(({ definition: { effect } }) => effect.kind === "modifier.apply" && effect.channel === "initiative" ? [effect.amount] : []));
  assert.deepEqual(does("Aria of Sacred Union"), [[1], [1], [2], [3], [3]]);
});

test("a Spell that someone has changed since is left alone", () => {
  const entry = growing("Flaming Dart"), spell = starter(entry.id);
  const change = (edit: (copy: typeof spell) => unknown) => { const copy = structuredClone(spell); edit(copy); return growthState(copy, entry); };
  assert.equal(change(() => null), "waiting");
  assert.equal(change(copy => { copy.containers[0].effects[0].quantity = 4; }), "changed");
  assert.equal(change(copy => { copy.containers[0].effects.push({ id: "own", ruleId: "healing", quantity: 1 }); }), "changed");
  assert.equal(change(copy => { copy.containers[0].id = "moved"; }), "changed");
  assert.equal(change(copy => { copy.progressive.milestones[2].changes = [{ kind: "remove-modifier", modifierId: "own" }]; }), "changed");
  assert.equal(change(copy => { copy.id = "another"; }), "changed");
});

test("Maelstrom Vortex reaches everyone in it, and its text says so", () => {
  const entry = spellSides.find(({ name }) => name === "Maelstrom Vortex")!, before = starter(entry.id);
  assert.equal(sidesState(before, entry), "waiting");
  const after = giveSides(before, entry), [{ effects: [damage] }] = after.containers;
  assert.deepEqual([sidesState(after, entry), damage.affects, damage.quantity, damage.description], ["done", undefined, 4, "Each Step: everyone in the vortex"]);
  assert.match(after.description, /^Everyone in the vortex/); assert.equal(calculateSpell(after).baseSpellManaCost, calculateSpell(before).baseSpellManaCost);
  assert.equal(sidesState({ ...before, description: "Mine" }, entry), "changed");
});
