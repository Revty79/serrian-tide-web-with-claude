"use client";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { openSpellCalculator, putAwayTableSpell, readyTableSpell } from "@/app/tabletop/spell-calculator-actions";
import { DAMAGE_TYPES } from "@/features/damage-types/damage-types";
import { formatMechanicalEffectSummary } from "@/features/mechanical-effects/summaries";
import { castAtTable, changeOf, changesAtTable, changesFor, everyContainer, everyPart, inSuccessesKey, openAtTable, resized, settleAtTable, tablePrice, withChange } from "@/features/spell-construction/at-the-table";
import { getRawCastingCircumstanceLabels, type RawCastingCircumstanceId } from "@/features/spell-construction/data/rawCastingRules";
import { getMagicType, SPELL_IDENTITY_BY_TRADITION } from "@/features/spell-construction/data/spellIdentity";
import { serrianTideRules as rules, rulesById } from "@/features/spell-construction/data/spellRules";
import { PRACTITIONER_MULTIPLIERS } from "@/features/spell-construction/data/practitionerRules";
import { calculateModifierCost, calculateRuleCost, calculateSpell } from "@/features/spell-construction/engine/calculateSpell";
import { validateSpell } from "@/features/spell-construction/engine/validateSpell";
import { adaptSpellToMechanicalEffects } from "@/features/spell-construction/mechanical-effects-adapter";
import type { AddOnRule } from "@/features/spell-construction/models/rules";
import type { EffectSelection, ModifierSelection, SpellCastingSystem, SpellContainer, SpellDocument } from "@/features/spell-construction/models/spell";
import { createStableId } from "@/features/spell-construction/utilities/ids";
import { createContainer, createEmptySpell, createModifierSelection } from "@/features/spell-construction/utilities/spellFactory";
import { traditionOf, type KnownSpell, type ReadySpell, type SpellTable } from "./model";
import styles from "./calculator.module.css";

/** The button that casts it outside a fight. */
type Cast = (ready: ReadySpell, characterId: number, after: () => void) => ReactNode;
type Draft = { from: string | null; spell: SpellDocument; noOpenSlot: boolean };
const signed = (mana: number) => mana > 0 ? `+${mana}` : mana < 0 ? `−${-mana}` : "0";
const first = (rule: AddOnRule) => rule.quantitySemantics === "total-quantity" ? 1 : 0;
const shared = ({ quantityMode, stacking }: { quantityMode: string; stacking: string }) => quantityMode !== "once" || stacking === "multiple";

/** A Spell changed or made up during play. It is only for this Character: what they know, or something new. */
export function SpellCalculator({ people, watch = "", cast }: {
  people: readonly { id: number; name: string }[];
  /** Something else on the page that changes what this Character can cast, such as their Mana. */
  watch?: string;
  cast: Cast;
}) {
  const [picked, pick] = useState(0);
  const who = people.length === 1 ? people[0] : people.find(({ id }) => id === picked);
  return <div className={styles.calculator}>
    {people.length > 1 && <label className="st-field">Who casts it<select className="st-control" value={who?.id ?? ""} onChange={event => pick(Number(event.target.value))}>
      <option value="">Choose a Character</option>{people.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>}
    {!people.length && <p>Nobody here can cast a Spell.</p>}
    {who && <Desk key={who.id} id={who.id} watch={watch} cast={cast}/>}
  </div>;
}

function Desk({ id, watch, cast }: { id: number; watch: string; cast: Cast }) {
  const [table, set] = useState<SpellTable>();
  const [problem, tell] = useState("");
  const [draft, edit] = useState<Draft>();
  const [busy, start] = useTransition();
  const [turn, next] = useState(0);
  useEffect(() => {
    let gone = false;
    openSpellCalculator(id).then(result => { if (gone) return; if ("problem" in result) tell(result.problem); else set(result.value); }, () => { if (!gone) tell("Reconnect and open this again."); });
    return () => { gone = true; };
  }, [id, watch, turn]);
  if (!table) return <p role={problem ? "alert" : "status"}>{problem || "Opening the Spells…"}</p>;
  const { magic, known, ready } = table;
  if (!magic.length) return <p>{table.character.name} has no magic to cast a Spell with.</p>;
  const begin = (key: string) => {
    tell("");
    const spell = known.find(entry => entry.key === key);
    edit(spell ? { from: key, spell: openAtTable(spell.spell, spell.level), noOpenSlot: false } : key === "new" ? { from: null, noOpenSlot: false,
      spell: { ...createEmptySpell(), castingSystem: magic[0]!.system, tradition: traditionOf(magic[0]!.system), containers: [createContainer()] } } : undefined);
  };
  const act = (work: () => Promise<{ value: ReadySpell | void } | { problem: string }>) => start(async () => {
    try {
      const result = await work();
      if ("problem" in result) return tell(result.problem);
      tell(""); set({ ...table, ready: result.value ?? null });
      if (result.value) edit(undefined);
    } catch { tell("Reconnect and try again."); }
  });
  return <>
    {ready && <section className={styles.ready} aria-label="Ready to cast">
      <p><strong>Ready: {ready.spell.name}</strong> ({ready.from ? "changed" : "new"}) · <b className="ct-mp">{ready.mana} Mana</b> · {ready.initiative} Initiative</p>
      {table.fighting ? <p>In the fight, choose it under Weapons, items &amp; powers.{ready.from?.startsWith("catalog:") ? "" : " It isn’t a Skill, so the G.O.D. first says what to roll."}</p> : null}
      <div className="ct-actions">{!table.fighting && cast(ready, id, () => next(turn + 1))}
        <button type="button" className="st-button" onClick={() => { tell(""); edit({ from: ready.from, spell: ready.spell, noOpenSlot: ready.circumstance === "no-open-framework-slot" }); }}>Change it</button>
        <button type="button" className="st-button" disabled={busy} onClick={() => act(async () => { const result = await putAwayTableSpell(id); return "problem" in result ? result : { value: undefined }; })}>Put it away</button></div>
    </section>}
    <label className="st-field">Spell<select className="st-control" value={draft ? draft.from ?? "new" : ""} onChange={event => begin(event.target.value)}>
      <option value="">Choose what to change, or make a new one</option>
      <option value="new">New Spell</option>
      {known.length > 0 && <optgroup label={`Spells ${table.character.name} knows`}>{known.map(({ key, spell }) => <option key={key} value={key}>{spell.name}</option>)}</optgroup>}
    </select></label>
    {!draft && !ready && <p>Change a Spell for this moment, or make one up. The Spell on the sheet stays as it is.</p>}
    {problem && <p role="alert" className={styles.problem}>{problem}</p>}
    {draft && <Editor key={draft.from ?? "new"} table={table} draft={draft} edit={edit} busy={busy} known={known.find(({ key }) => key === draft.from)}
      ready={spell => act(() => readyTableSpell({ characterId: id, from: draft.from, spell, noOpenSlot: draft.noOpenSlot }))} again={() => begin(draft.from ?? "new")}/>}
  </>;
}

function Editor({ table, draft, edit, known, ready, again, busy }: { table: SpellTable; draft: Draft; edit: (draft: Draft) => void; known?: KnownSpell; ready: (spell: SpellDocument) => void; again: () => void; busy: boolean }) {
  const opened = useMemo(() => known ? openAtTable(known.spell, known.level) : null, [known]);
  const spell = useMemo(() => settleAtTable(draft.spell, opened), [draft.spell, opened]);
  const system = known?.system ?? draft.spell.castingSystem, magic = table.magic.find(entry => entry.system === system) ?? table.magic[0]!;
  const framework = magic.frameworks.find(({ id }) => id === draft.spell.frameworkSkillId), { label } = SPELL_IDENTITY_BY_TRADITION[traditionOf(magic.system)];
  const circumstance: RawCastingCircumstanceId = known ? "have-spell" : framework?.has.includes(magic.system) ? "have-framework" : draft.noOpenSlot ? "no-open-framework-slot" : "no-framework";
  const price = tablePrice(spell, known?.spell ?? null, magic.level), now = castAtTable(spell, known?.spell ?? null, magic.level, circumstance);
  const before = known && opened && castAtTable(opened, known.spell, magic.level, circumstance), changes = opened ? changesAtTable(opened, spell) : [];
  const mana = new Map(calculateSpell(spell).breakdown.map(({ id, cost }) => [id, cost])), does = effectsOf(spell);
  const issues = validateSpell(spell).issues, wrong = issues.filter(({ severity }) => severity === "ERROR"), notes = issues.filter(({ severity, id }) => severity === "WARNING" && !["spell-no-name", "spell-no-path"].includes(id));
  const needs = known ? changes.length ? "" : "Change something first. The Spell itself is under Spells." : !draft.spell.name.trim() ? "Give the Spell a name." : !framework ? `Choose its ${label}.` : "";
  const multiplier = PRACTITIONER_MULTIPLIERS[price.baseSpellMastery][magic.level], more = now.circumstance.adjustmentPercent;

  const change = (work: (copy: SpellDocument) => void) => { const copy = structuredClone(draft.spell); work(copy); edit({ ...draft, spell: copy }); };
  const inside = (id: string, work: (container: SpellContainer) => void) => change(copy => { const found = everyContainer(copy.containers).find(entry => entry.id === id); if (found) work(found); });
  const was = new Map(opened ? everyPart(opened).map(part => [part.id, part]) : []);
  const tools: Tools = { mana, does, was, inside, name: spell.name,
    remove: id => change(copy => { const without = (list: SpellContainer[]): SpellContainer[] => list.filter(entry => entry.id !== id).map(entry => ({ ...entry, children: without(entry.children) })); copy.containers = without(copy.containers); }) };

  return <form onSubmit={event => { event.preventDefault(); if (!wrong.length && !needs) ready(spell); }}>
    <div className={styles.price} role="status">
      <strong className="ct-mp">{before && before.finalCastingMana !== now.finalCastingMana ? `${before.finalCastingMana} → ` : ""}{now.finalCastingMana} Mana</strong>
      <strong>{before && before.finalCombatCastingTime !== now.finalCombatCastingTime ? `${before.finalCombatCastingTime} → ` : ""}{now.finalCombatCastingTime} Initiative</strong>
      <span className={now.finalCastingMana > magic.mana ? styles.short : undefined}>{table.character.name} has {magic.mana} of {magic.maximum} Mana</span>
      <small>{price.baseSpellManaCost} Mana, {price.baseSpellMastery} Spell{multiplier === 1 ? "" : ` · ×${multiplier} for a ${magic.level}`}{more ? ` · +${more}%: ${getRawCastingCircumstanceLabels(circumstance, getMagicType(traditionOf(magic.system))).fullLabel}` : ""} · {now.finalOutOfCombatCastingTimeSeconds} seconds outside a fight</small>
    </div>
    {!known && <div className={styles.about}>
      <label className="st-field">Name<input className="st-control" maxLength={120} value={draft.spell.name} onChange={event => change(copy => { copy.name = event.target.value; })}/></label>
      {table.magic.length > 1 && <label className="st-field">Magic<select className="st-control" value={magic.system} onChange={event => { const next = event.target.value as SpellCastingSystem; change(copy => { copy.castingSystem = next; copy.tradition = traditionOf(next); copy.frameworkSkillId = undefined; }); }}>
        {table.magic.map(entry => <option key={entry.system}>{entry.system}</option>)}</select></label>}
      <label className="st-field">{label}<select className="st-control" value={draft.spell.frameworkSkillId ?? ""} onChange={event => { const next = Number(event.target.value); change(copy => { copy.frameworkSkillId = next || undefined; }); }}>
        <option value="">Choose a {label}</option>
        {[true, false].map(has => { const list = magic.frameworks.filter(entry => entry.has.includes(magic.system) === has); return list.length > 0 && <optgroup key={String(has)} label={has ? `${table.character.name} has` : `${table.character.name} doesn’t have`}>{list.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</optgroup>; })}
      </select></label>
      {framework && circumstance !== "have-framework" && <label className={styles.tick}><input type="checkbox" checked={draft.noOpenSlot} onChange={event => edit({ ...draft, noOpenSlot: event.target.checked })}/> No open {label} slot</label>}
    </div>}

    {draft.spell.containers.map(entry => <Container key={entry.id} container={entry} tools={tools}/>)}
    <fieldset className={styles.container}><legend>The whole Spell</legend>
      <ul>{draft.spell.modifiers.map(entry => <Modifier key={entry.id} entry={entry} mana={mana.get(entry.id) ?? 0} set={quantity => change(copy => { copy.modifiers = resizeIn(copy.modifiers, entry.id, quantity); })}/>)}</ul>
      <div className={styles.add}>
        <Add label="Add a modifier" groups={[["Modifiers", rules.modifiers.filter(({ id }) => id !== "progressive-spell" && !draft.spell.modifiers.some(({ ruleId }) => ruleId === id)).map(rule => [rule.id, rule.name, calculateModifierCost(rule, 1)])]]}
          add={id => change(copy => { copy.modifiers.push(createModifierSelection(id)); })}/>
        <Add label="Add a container" groups={[["Containers", rules.containers.map(rule => [rule.id, rule.name, calculateRuleCost(rule.cost)])]]} add={id => change(copy => { copy.containers.push(createContainer(id)); })}/>
      </div>
    </fieldset>

    {changes.length > 0 && <section aria-label="What is different"><h3>What is different</h3>
      <ul className={styles.changes}>{changes.map(({ kind, text, mana: cost }, index) => <li key={index}><span>{kind === "added" ? "Added" : kind === "removed" ? "Taken out" : "Changed"}</span>{text}<b>{cost ? `${signed(cost)} Mana` : "same Mana"}</b></li>)}</ul></section>}
    {wrong.length > 0 && <section aria-label="Still to fix"><h3>Still to fix</h3><ul className={styles.problem}>{wrong.map(({ id, message, explanation }) => <li key={id}><strong>{message}.</strong> {explanation}</li>)}</ul></section>}
    {notes.length > 0 && <details><summary>Good to know · {notes.length}</summary><ul>{notes.map(({ id, message, explanation }) => <li key={id}><strong>{message}.</strong> {explanation}</li>)}</ul></details>}
    <div className={`ct-actions ${styles.end}`}>
      <button className="st-button is-primary" disabled={busy || !!wrong.length || !!needs}>{busy ? "One moment…" : "Ready this Spell"}</button>
      <button type="button" className="st-button" onClick={again}>Start over</button>
      {needs && <small>{needs}</small>}
    </div>
  </form>;
}

type Tools = { mana: ReadonlyMap<string, number>; does: ReadonlyMap<string, string>; was: ReadonlyMap<string, EffectSelection>; name: string;
  inside: (id: string, work: (container: SpellContainer) => void) => void; remove: (id: string) => void };
const resizeIn = <T extends ModifierSelection>(list: T[], id: string, quantity: number) => quantity ? list.map(entry => entry.id === id ? { ...entry, quantity } : entry) : list.filter(entry => entry.id !== id);

/** What each part does by itself, in words. Everything else is for the G.O.D. */
function effectsOf(spell: SpellDocument): Map<string, string> {
  const adapted = adaptSpellToMechanicalEffects(spell), found = new Map<string, string>();
  for (const { spellEffectId, definition: { effect } } of adapted.effects) {
    const [id] = spellEffectId.split("/") as [string], text = effect.kind === "manual" ? "Your G.O.D. applies this." : formatMechanicalEffectSummary(effect).replace(`${spell.name} · `, "");
    found.set(id, [found.get(id), text].filter(Boolean).join(", "));
  }
  return found;
}

function Container({ container, tools }: { container: SpellContainer; tools: Tools }) {
  const { id, containerRuleId: type, effects, durations, shape, multiTarget } = container, { mana, inside } = tools;
  const rule = rulesById.containers.get(type), fits = (entry: { placement: { allowedContainerTypeIds?: readonly string[] } }) => entry.placement.allowedContainerTypeIds?.includes(type) ?? true;
  const shapeRule = shape && rulesById.shapes.get(shape.ruleId);
  return <fieldset className={styles.container}>
    <legend>{rule?.name ?? type} · {mana.get(id) ?? 0} Mana</legend>
    <div className={styles.frame}>
      <label className="st-field">Range<select className="st-control" value={container.rangeRuleId ?? ""} onChange={event => inside(id, copy => { copy.rangeRuleId = event.target.value || undefined; copy.rangeDescription = undefined; })}>
        <option value="">None</option>{rules.ranges.map(entry => <option key={entry.id} value={entry.id}>{entry.name} · {calculateRuleCost(entry.cost)} Mana</option>)}</select></label>
      {(type === "aoe" || shape) && <label className="st-field">Shape<select className="st-control" value={shape?.ruleId ?? ""} onChange={event => inside(id, copy => { copy.shape = event.target.value ? { id: copy.shape?.id ?? createStableId("addon"), ruleId: event.target.value, quantity: copy.shape?.quantity ?? 0 } : undefined; })}>
        <option value="">None</option>{rules.shapes.map(entry => <option key={entry.id} value={entry.id}>{entry.name} · {calculateRuleCost(entry.cost, 0)} Mana</option>)}</select></label>}
      {shape && <div className="st-field">{shapeRule?.incrementLabel ?? "Larger"}<Size label="Shape size" value={shape.quantity} min={0} set={quantity => inside(id, copy => { copy.shape = { ...copy.shape!, quantity }; })}/></div>}
      <button type="button" className={`st-button ${styles.out}`} onClick={() => tools.remove(id)}>Take out this container</button>
    </div>
    <ul>
      {effects.map(part => <Part key={part.id} part={part} tools={tools} set={next => inside(id, copy => { copy.effects = next ? copy.effects.map(entry => entry.id === part.id ? next : entry) : copy.effects.filter(entry => entry.id !== part.id); })}/>)}
      {durations.map(entry => { const lasts = rulesById.durations.get(entry.ruleId), name = lasts?.name ?? entry.ruleId;
        return <Row key={entry.id} name={name} mana={mana.get(entry.id)} remove={() => inside(id, copy => { copy.durations = copy.durations.filter(other => other.id !== entry.id); })}>
          {lasts?.quantitySemantics === "total-quantity" && <Size label={lasts.incrementLabel ?? name} value={entry.quantity} set={quantity => inside(id, copy => { copy.durations = resizeIn(copy.durations, entry.id, quantity); })}/>}</Row>; })}
      {multiTarget && <Row name={rules.multiTarget.name} mana={mana.get(`${id}:multi-target`)} remove={() => inside(id, copy => { copy.multiTarget = undefined; })}>
        <Size label="Additional targets" value={multiTarget.additionalTargets} set={additionalTargets => inside(id, copy => { copy.multiTarget = { ...copy.multiTarget!, additionalTargets }; })}/></Row>}
      {container.modifiers.map(entry => <Modifier key={entry.id} entry={entry} mana={mana.get(entry.id) ?? 0} set={quantity => inside(id, copy => { copy.modifiers = resizeIn(copy.modifiers, entry.id, quantity); })}/>)}
    </ul>
    <Add label="Add a part" groups={[
      ["What it does", rules.effects.filter(entry => fits(entry) && !effects.some(({ ruleId }) => ruleId === entry.id && entry.stacking === "single")).map(entry => [`effect ${entry.id}`, entry.name, calculateRuleCost(entry.cost)])],
      ["How long it lasts", rules.durations.filter(entry => !durations.some(({ ruleId }) => ruleId === entry.id)).map(entry => [`duration ${entry.id}`, entry.name, calculateRuleCost(entry.cost, first(entry))])],
      ["Who it reaches", multiTarget || !fits(rules.multiTarget) ? [] : [["targets", rules.multiTarget.name, calculateRuleCost(rules.multiTarget.cost, 1)]]],
      ["A container inside this one", rules.containers.map(entry => [`container ${entry.id}`, entry.name, calculateRuleCost(entry.cost)])],
    ]} add={choice => { const [kind, key = ""] = choice.split(" "); inside(id, copy => {
      if (kind === "effect") copy.effects.push(withChange({ id: createStableId("effect"), ruleId: key, quantity: 1 }, changesFor(key)[0]?.key ?? "", tools.name));
      else if (kind === "duration") copy.durations.push({ id: createStableId("addon"), ruleId: key, quantity: first(rulesById.durations.get(key)!) });
      else if (kind === "targets") copy.multiTarget = { ruleId: rules.multiTarget.id, additionalTargets: 1 };
      else copy.children.push(createContainer(key));
    }); }}/>
    {container.children.map(child => <Container key={child.id} container={child} tools={tools}/>)}
  </fieldset>;
}

function Part({ part, tools, set }: { part: EffectSelection; tools: Tools; set: (part?: EffectSelection) => void }) {
  const rule = rulesById.effects.get(part.ruleId), name = rule?.name ?? part.ruleId, known = tools.was.get(part.id), choices = known ? [] : changesFor(part.ruleId);
  const change = changeOf(part), other = choices.length ? inSuccessesKey(change) : "", successes = change.startsWith("successes:");
  const types = part.damageType && !(DAMAGE_TYPES as readonly string[]).includes(part.damageType) ? [part.damageType, ...DAMAGE_TYPES] : DAMAGE_TYPES;
  return <Row name={name} mana={tools.mana.get(part.id)} remove={() => set()} note={[tools.does.get(part.id), known?.description].filter(Boolean).join(" · ")}>
    {rule?.stacking === "scalable" && <Size label={rule.quantityLabel ?? name} value={part.quantity} set={quantity => set(resized(part, quantity, tools.name, known))}/>}
    {choices.length > 0 && <select className="st-control" aria-label={`What this ${name} changes`} value={successes ? other : change} onChange={event => set(withChange(part, event.target.value, tools.name))}>
      {choices.filter(({ key }) => !key.startsWith("successes:")).map(({ key, label }) => <option key={key} value={key}>{label}</option>)}<option value="">Something else</option></select>}
    {other && <label className={styles.tick}><input type="checkbox" checked={successes} onChange={() => set(withChange(part, other, tools.name))}/> Successes instead of percent, for twice the Mana</label>}
    {part.ruleId === "damage" && <select className="st-control" aria-label="Damage Type" value={part.damageType ?? ""} onChange={event => set({ ...part, damageType: event.target.value || undefined })}>
      <option value="">No Damage Type</option>{types.map(type => <option key={type}>{type}</option>)}</select>}
    {part.ruleId === "healing" && <select className="st-control" aria-label="Healing Application" value={part.healingScope ?? ""} onChange={event => set({ ...part, healingScope: (event.target.value || undefined) as EffectSelection["healingScope"] })}>
      <option value="">G.O.D. says where</option><option value="full-body">Full Body</option><option value="area">One part of the body</option></select>}
    <select className="st-control" aria-label={`Who this ${name} is for`} value={part.affects ?? ""} onChange={event => set({ ...part, affects: (event.target.value || undefined) as EffectSelection["affects"] })}>
      <option value="">Everyone</option><option value="allies">Allies only</option><option value="enemies">Enemies only</option></select>
  </Row>;
}

function Modifier({ entry, mana, set }: { entry: ModifierSelection; mana: number; set: (quantity: number) => void }) {
  const rule = rulesById.modifiers.get(entry.ruleId), name = rule?.name ?? entry.ruleId;
  return <Row name={name} mana={mana} remove={() => set(0)} note={rule?.initiativePerQuantity ? `+${rule.initiativePerQuantity * entry.quantity} Initiative to cast` : rule?.usageGuidance}>
    {rule && shared(rule) && <Size label={rule.quantityLabel ?? name} value={entry.quantity} max={rule.maximumQuantity} set={set}/>}</Row>;
}

function Row({ name, mana = 0, note, remove, children }: { name: string; mana?: number; note?: string; remove: () => void; children?: ReactNode }) {
  return <li className={styles.row}><strong>{name}</strong><div>{children}</div><b>{mana}</b>
    <button type="button" className="st-button" aria-label={`Take out ${name}`} title="Take it out" onClick={remove}>×</button>{note && <small>{note}</small>}</li>;
}

function Size({ label, value, min = 1, max = 999, set }: { label: string; value: number; min?: number; max?: number; set: (value: number) => void }) {
  const give = (next: number) => { if (Number.isInteger(next) && next >= min && next <= max) set(next); };
  return <span className={styles.size}><button type="button" className="st-button" aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => give(value - 1)}>−</button>
    <input className="st-control" aria-label={label} inputMode="numeric" value={value} onFocus={event => event.target.select()} onChange={event => give(Number(event.target.value))}/>
    <button type="button" className="st-button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => give(value + 1)}>+</button></span>;
}

function Add({ label, groups, add }: { label: string; groups: readonly (readonly [title: string, options: readonly (readonly [key: string, name: string, mana: number])[]])[]; add: (key: string) => void }) {
  return <select className={`st-control ${styles.adds}`} aria-label={label} value="" onChange={event => { if (event.target.value) add(event.target.value); }}>
    <option value="">{label}…</option>
    {groups.map(([title, options]) => options.length > 0 && <optgroup key={title} label={title}>{options.map(([key, name, mana]) => <option key={key} value={key}>{name} · {mana} Mana</option>)}</optgroup>)}
  </select>;
}
