"use client";

import { useEffect, useState, type ReactNode } from "react";

import {
  executeCharacterSpellCastAction,
  prepareCharacterSpellCast,
} from "./spell-runtime-actions";
import type {
  SpellCastExecutionResult,
  SpellCastRequest,
  SpellCastRuntimeSelections,
  SpellCastSourceRequest,
  SpellLifeCost,
} from "@/features/characters/character-spell-runtime";
import type { SpellCastPreparation } from "@/features/characters/character-spell-runtime-service";

import { manualPart } from "@/features/mechanical-effects/manual";
import { GiveLife } from "./give-life";
import "./spell-cast-dialog.css";

const EMPTY_SELECTIONS: SpellCastRuntimeSelections = {
  targetGroups: {},
  applications: {},
};

function messageFor(error: unknown): string {
  return error instanceof Error ? error.message : "The Spell cast could not be prepared.";
}

function statusLabel(status: SpellCastPreparation["plan"]["status"]): string {
  if (status === "needs-selection") return "Selections required";
  if (status === "insufficient-mana") return "Not enough Mana";
  if (status === "invalid") return "Invalid cast";
  return "Ready to cast";
}

function ManualPart({ effect }: { effect: { title: string; description: string } }) {
  const { name, notes } = manualPart(effect.title, effect.description);
  return <article><strong>{name}</strong>{notes.length ? <p>{notes.join("\n")}</p> : null}</article>;
}

/** What happens to a caster who casts without the Mana. */
function LifeRisk({ life, name }: { life: SpellLifeCost; name: string }) {
  const { missingMana, hitPoints, hitPointsLeft } = life;
  const after = hitPointsLeft === null ? null : hitPointsLeft - hitPoints;
  return <>
    <p>{name} is {missingMana} Mana short. If the Spell works, it takes {hitPoints} {hitPoints === 1 ? "hit point" : "hit points"} for the rest. If it fails, it only takes the Mana.</p>
    {after === null ? null : <p><strong>{after < 0 ? `That kills ${name}.` : after === 0 ? `That leaves ${name} unconscious with no hit points.` : `That leaves ${name} with ${after} ${after === 1 ? "hit point" : "hit points"}.`}</strong></p>}
    <p>Magic can&apos;t heal hit points lost this way. Only time can.</p>
  </>;
}

const executeImmediateSpellCast = (request: SpellCastRequest) => (
  executeCharacterSpellCastAction(request, true)
);

export function SpellCastDialog({
  casterCharacterId,
  source,
  onClose,
  onCast,
  prepareCast = prepareCharacterSpellCast,
  executeCast = executeImmediateSpellCast,
  confirmationLabel,
  confirmationContent,
}: {
  casterCharacterId: number;
  source: SpellCastSourceRequest;
  onClose: () => void;
  onCast?: (result: SpellCastExecutionResult) => void;
  prepareCast?: (request: SpellCastRequest) => Promise<SpellCastPreparation>;
  executeCast?: (request: SpellCastRequest) => Promise<SpellCastExecutionResult | null>;
  confirmationLabel?: string;
  confirmationContent?: ReactNode;
}) {
  const [selections, setSelections] = useState<SpellCastRuntimeSelections>(EMPTY_SELECTIONS);
  const [target, setTarget] = useState("");
  const [risksLife, setRisksLife] = useState(false);
  const [components, setComponents] = useState<number>();
  const [preparation, setPreparation] = useState<SpellCastPreparation | null>(null);
  const [result, setResult] = useState<SpellCastExecutionResult | null>(null);
  const [busy, setBusy] = useState(true);
  const [previewDirty, setPreviewDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function requestFor(risk = risksLife, used = components): SpellCastRequest {
    return { casterCharacterId, source, selections, ...(target ? { target: Number(target) } : {}), ...(risk ? { risksLife: true } : {}), ...(used === undefined ? {} : { components: used }) };
  }

  async function preview(risk = risksLife, used = components) {
    setBusy(true);
    setError(null);
    try {
      setPreparation(await prepareCast(requestFor(risk, used)));
      setPreviewDirty(false);
    } catch (caught) {
      setPreparation(null);
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const initial = {
      targetGroups: {},
      applications: {},
    } satisfies SpellCastRuntimeSelections;
    let cancelled = false;
    void prepareCast({ casterCharacterId, source, selections: initial })
      .then((next) => {
        if (cancelled) return;
        setPreparation(next);
        setBusy(false);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setError(messageFor(caught));
        setBusy(false);
      });
    return () => { cancelled = true; };
  }, [casterCharacterId, prepareCast, source]);

  function selectTarget(groupId: string, characterId: number, selected: boolean) {
    setSelections((current) => {
      const existing = current.targetGroups[groupId] ?? [];
      const nextIds = selected
        ? [...existing, characterId]
        : existing.filter((id) => id !== characterId);
      return {
        ...current,
        targetGroups: { ...current.targetGroups, [groupId]: nextIds },
        applications: selected
          ? current.applications
          : Object.fromEntries(
              Object.entries(current.applications).filter(
                ([applicationKey]) => !applicationKey.endsWith(`:${characterId}`),
              ),
            ),
      };
    });
    setPreviewDirty(true);
    setResult(null);
  }

  function markEnemy(characterId: number, enemy: boolean) {
    setSelections((current) => ({
      ...current,
      enemies: [...(current.enemies ?? []).filter((id) => id !== characterId), ...(enemy ? [characterId] : [])],
      applications: Object.fromEntries(
        Object.entries(current.applications).filter(([key]) => !key.endsWith(`:${characterId}`)),
      ),
    }));
    setPreviewDirty(true);
    setResult(null);
  }

  function setApplicationSelection(
    applicationKey: string,
    value: string,
  ) {
    setSelections((current) => ({
      ...current,
      applications: {
        ...current.applications,
        [applicationKey]: value.startsWith("hit:")
          ? { hitLocationNumber: Number(value.slice(4)), poolKey: null }
          : value.startsWith("pool:")
            ? { poolKey: value.slice(5), hitLocationNumber: null }
            : { poolKey: null, hitLocationNumber: null },
      },
    }));
    setPreviewDirty(true);
    setResult(null);
  }

  async function execute() {
    if (!preparation?.plan.ready || previewDirty || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await executeCast(requestFor());
      if (next) {
        setResult(next);
        onCast?.(next);
      } else {
        onClose();
      }
    } catch (caught) {
      setError(messageFor(caught));
      setPreviewDirty(true);
    } finally {
      setBusy(false);
    }
  }

  const plan = preparation?.plan ?? null;

  return (
    <div className="spell-cast-dialog" role="dialog" aria-modal="true" aria-labelledby="spell-cast-dialog-title">
      <div className="spell-cast-dialog__surface">
        <header className="spell-cast-dialog__header">
          <div>
            <p>CAST A SPELL</p>
            <h2 id="spell-cast-dialog-title">{result?.spell.name ?? plan?.spell.name ?? "Prepare Spell Cast"}</h2>
          </div>
          <button type="button" onClick={onClose}>Close</button>
        </header>

        {error ? <p className="spell-cast-dialog__error" role="alert">{error}</p> : null}
        {busy && !plan ? <p className="spell-cast-dialog__loading">Resolving caster, Spell, and Active State…</p> : null}

        {result ? (
          <section className="spell-cast-dialog__result" aria-live="polite">
            <p>{result.roll.succeeded ? "THE SPELL WORKS" : "THE SPELL FAILS"}</p>
            <h3>Rolled {result.roll.resultTotal}, needed {result.roll.finalTarget}. {result.roll.succeeded ? `${result.roll.totalSuccesses} ${result.roll.totalSuccesses === 1 ? "success" : "successes"}` : "No success"}</h3>
            {result.roll.criticalSuccess || result.roll.criticalFailure ? <p>A critical roll. Your G.O.D. says what else happens.</p> : null}
            <dl className="spell-cast-dialog__facts">
              <div><dt>Mana Spent</dt><dd>{result.manaSpent}</dd></div>
              {result.life ? <div><dt>Hit Points Taken</dt><dd>{result.life.hitPoints}</dd></div> : null}
              <div><dt>Current Mana</dt><dd>{result.finalMana.currentMana} / {result.finalMana.maximumMana}</dd></div>
              <div><dt>Applied</dt><dd>{result.automaticEffects.length}</dd></div>
              <div><dt>For your G.O.D.</dt><dd>{result.manualEffects.length}</dd></div>
            </dl>
            {result.life && result.life.hitPointsLeft !== null && result.life.hitPointsLeft <= 0 ? <p><strong>{result.caster.name} {result.life.hitPointsLeft < 0 ? "gave more life than they had, and dies" : "has no hit points left and is unconscious"}.</strong></p> : null}
            {result.backlash ? <p><strong>Backlash: it strikes back at {result.caster.name}.</strong></p> : null}
            {result.automaticEffects.length > 0 ? (
              <div className="spell-cast-dialog__section">
                <h4>What happened</h4>
                <ol>{result.automaticEffects.map((effect) => (
                  <li key={effect.applicationKey}><strong>{effect.targetName}</strong> — {effect.summary}</li>
                ))}</ol>
              </div>
            ) : null}
            {result.manualEffects.length > 0 ? (
              <div className="spell-cast-dialog__section is-manual">
                <h4>For your G.O.D. to decide</h4>
                {result.manualEffects.map((effect) => (
                  <ManualPart key={effect.spellEffectId} effect={effect} />
                ))}
              </div>
            ) : null}
            <button type="button" className="spell-cast-dialog__primary" onClick={onClose}>Done</button>
          </section>
        ) : plan ? (
          <>
            <div className={`spell-cast-dialog__status is-${plan.status}`}>
              <strong>{statusLabel(plan.status)}</strong>
              <span>{previewDirty ? "Something changed. Refresh the preview before you cast." : "Nothing is spent until you cast."}</span>
            </div>

            <dl className="spell-cast-dialog__facts">
              <div><dt>Caster</dt><dd>{plan.caster.name}</dd></div>
              <div><dt>Casting System</dt><dd>{plan.caster.system}</dd></div>
              <div><dt>Practitioner Level</dt><dd>{plan.caster.practitionerLevel}</dd></div>
              {plan.castingCircumstance !== "have-spell" ? <div><dt>Circumstance</dt><dd>{plan.castingCircumstance === "have-framework" ? "Without the Spell" : "Without the framework"}</dd></div> : null}
              <div><dt>Current Mana</dt><dd>{plan.currentMana} / {plan.maximumMana}</dd></div>
              <div><dt>Final Mana Cost</dt><dd>{plan.finalManaCost}</dd></div>
              <div><dt>Mana After Cast</dt><dd>{plan.manaAfterCast}</dd></div>
              {plan.check?.target ? <div><dt>Casting Roll</dt><dd>{plan.check.target} or higher</dd></div> : null}
              <div><dt>Casting Time</dt><dd>{plan.finalOutOfCombatCastingTimeSeconds}s</dd></div>
              {plan.activeProgressiveTier ? <div><dt>Active Progressive Tier</dt><dd>{plan.activeProgressiveTier}</dd></div> : null}
            </dl>

            {plan.check?.fromGod ? (
              <div className="spell-cast-dialog__section">
                <label>
                  <span>You have no Skill for this Spell, so your G.O.D. says what to roll. Number needed</span>{" "}
                  <input type="number" min={1} max={100} step={1} value={target} onChange={(event) => { setTarget(event.target.value); setPreviewDirty(true); setResult(null); }} />
                </label>
              </div>
            ) : null}
            {plan.terms.components ? (
              <div className="spell-cast-dialog__section">
                <label>
                  <span>Components used</span>{" "}
                  <select value={plan.componentsUsed} disabled={busy} onChange={(event) => { const used = Number(event.target.value); setComponents(used); setResult(null); void preview(risksLife, used); }}>
                    {Array.from({ length: plan.terms.components.count + 1 }, (_, used) => <option key={used} value={used}>{used === 0 ? "None" : used}</option>)}
                  </select>
                </label>
                <p>{plan.terms.components.about ? `${plan.terms.components.about}. ` : ""}Each component lowers the Mana cost. The Spell works without them too.</p>
              </div>
            ) : null}
            {plan.backlash ? <div className="spell-cast-dialog__section is-warning"><h3>Backlash</h3><p>{plan.backlash.length ? `If it fails, its damage hits ${plan.caster.name}: ${plan.backlash.join(", ")}.` : `If it fails, your G.O.D. decides what it does to ${plan.caster.name}.`}</p></div> : null}
            {plan.terms.surroundings ? <div className="spell-cast-dialog__section"><p>The surroundings can change this Spell{plan.terms.surroundings.about ? `: ${plan.terms.surroundings.about}` : ""}. Ask your G.O.D. what they do to it before you cast.</p></div> : null}
            {plan.terms.delayed ? <div className="spell-cast-dialog__section"><p>This Spell can wait before it goes off. Outside a fight nothing counts down, so cast it here at the moment it goes off.</p></div> : null}
            {plan.life ? (
              <div className="spell-cast-dialog__section is-warning">
                <h3>Not enough Mana</h3>
                <LifeRisk life={plan.life} name={plan.caster.name} />
                <label>
                  <input type="checkbox" checked={risksLife} disabled={busy} onChange={(event) => { setRisksLife(event.target.checked); setResult(null); void preview(event.target.checked); }} />{" "}
                  <span>Cast it anyway and risk {plan.life.hitPoints} {plan.life.hitPoints === 1 ? "hit point" : "hit points"}</span>
                </label>
                <GiveLife characterId={casterCharacterId} disabled={busy} onGiven={() => preview()} />
              </div>
            ) : null}
            {plan.warnings.length > 0 ? (
              <div className="spell-cast-dialog__section is-warning">
                <h3>Warnings</h3>
                <ul>{plan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
              </div>
            ) : null}
            {plan.issues.length > 0 ? (
              <div className="spell-cast-dialog__section is-error">
                <h3>{plan.status === "needs-selection" ? "Required selections" : "Cast issues"}</h3>
                <ul>{plan.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
              </div>
            ) : null}

            {plan.targetGroups.length > 0 ? (
              <div className="spell-cast-dialog__section">
                <h3>Automatic effects</h3>
                <ol>{plan.automaticEffects.map((effect) => (
                  <li key={effect.spellEffectId}>
                    {effect.summary}
                    {effect.affects === "allies" ? " · Allies only" : effect.affects === "enemies" ? " · Enemies only" : ""}
                    {plan.targetGroups.length > 1 ? ` · ${plan.targetGroups.find(({ id }) => id === effect.targetGroupId)?.label ?? ""}` : ""}
                  </li>
                ))}</ol>
              </div>
            ) : null}

            {plan.targetGroups.length > 0 ? (
              <div className="spell-cast-dialog__section">
                <h3>Who it reaches</h3>
                {plan.reach.leaveOut > 0 ? <p>Exclude Target: up to {plan.reach.leaveOut} of the people in it can be left out. Don&apos;t choose them.</p> : null}
                {plan.reach.add > 0 ? <p>Include Target: you can also choose up to {plan.reach.add} it wouldn&apos;t reach.</p> : null}
                {plan.targetGroups.map((group) => {
                  const selectedIds = selections.targetGroups[group.id] ?? group.selectedTargetIds;
                  const sided = plan.automaticEffects.some((effect) => effect.affects && effect.targetGroupId === group.id);
                  const atCapacity = group.capacity !== null && selectedIds.length >= group.capacity;
                  return (
                    <fieldset key={group.id} className="spell-cast-dialog__target-group">
                      <legend>{group.label}</legend>
                      <p>
                        {[group.rangeLabel, group.shapeLabel].filter(Boolean).join(" · ") || "No range detail"}
                        {group.kind === "aoe" ? " · There is no map here, so choose everyone in it." : ""}
                      </p>
                      <small>
                        {group.selfTargeted
                          ? `Only ${plan.caster.name}.`
                          : group.capacity === null
                            ? "Choose everyone it affects."
                            : group.capacity === 1 ? "Choose one Character." : `Choose up to ${group.capacity} Characters.`}
                      </small>
                      {group.selfTargeted ? null : (
                        <div className="spell-cast-dialog__target-options">
                          {(preparation?.targetOptions ?? []).map((option) => {
                            const checked = selectedIds.includes(option.characterId);
                            return (
                              <div key={option.characterId}><label>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={!checked && atCapacity}
                                  onChange={(event) => selectTarget(group.id, option.characterId, event.target.checked)}
                                />
                                <span>{option.name}{option.isNpc ? ` · ${option.npcKind} NPC` : " · PC"}</span>
                              </label>{sided && checked && option.characterId !== casterCharacterId ? <label>
                                <input
                                  type="checkbox"
                                  checked={!!selections.enemies?.includes(option.characterId)}
                                  onChange={(event) => markEnemy(option.characterId, event.target.checked)}
                                />
                                <span>{option.name} is an enemy</span>
                              </label> : null}</div>
                            );
                          })}
                        </div>
                      )}
                    </fieldset>
                  );
                })}
              </div>
            ) : null}

            {plan.automaticApplications.length > 0 ? (
              <div className="spell-cast-dialog__section">
                <h3>Automatic effects</h3>
                <ol className="spell-cast-dialog__applications">
                  {plan.automaticApplications.map((application) => {
                    const reached = plan.targetResults.find(({ characterId }) => (
                      characterId === application.targetCharacterId
                    ));
                    const selection = selections.applications[application.applicationKey];
                    const value = selection?.hitLocationNumber !== null && selection?.hitLocationNumber !== undefined
                      ? `hit:${selection.hitLocationNumber}`
                      : selection?.poolKey
                        ? `pool:${selection.poolKey}`
                        : "";
                    const needsLocation = application.plan.requirements.includes("hit-location-or-hp-pool");
                    const needsPool = application.plan.requirements.includes("hp-pool");
                    const movesOn = application.plan.effect?.kind === "health.heal" && application.plan.effect.scope === "moves-on";
                    return (
                      <li key={application.applicationKey}>
                        <div><strong>{application.targetName}</strong><span>{application.plan.summary}</span></div>
                        {application.awaitsRoll ? <small>The casting roll picks the part that is hit. More successes do more.</small> : null}
                        {reached && !application.awaitsRoll && (needsLocation || needsPool || movesOn) ? (
                          <label>
                            <span>{movesOn ? "Heal first" : needsLocation ? "Exact hit location or HP Pool" : "HP Pool"}</span>
                            <select value={value} onChange={(event) => setApplicationSelection(application.applicationKey, event.target.value)}>
                              <option value="">{movesOn ? "Where it is needed most" : `Choose a part of ${application.targetName}'s body`}</option>
                              {needsLocation ? reached.anatomy.hitLocations.map((location) => (
                                <option key={`hit:${location.result}`} value={`hit:${location.result}`}>
                                  Roll {location.result}: {location.name} → {location.poolName}
                                </option>
                              )) : null}
                              {reached.anatomy.pools.map((pool) => (
                                <option key={`pool:${pool.key}`} value={`pool:${pool.key}`}>{movesOn ? pool.name : `HP Pool: ${pool.name}`}</option>
                              ))}
                            </select>
                          </label>
                        ) : null}
                        {!application.awaitsRoll && application.plan.missingSelections.length > 0 ? (
                          <small>Still needed: {application.plan.missingSelections.join(", ")}</small>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : null}

            {plan.manualEffects.length > 0 ? (
              <div className="spell-cast-dialog__section is-manual">
                <h3>For your G.O.D. to decide</h3>
                {plan.manualEffects.map((effect) => (
                  <ManualPart key={effect.spellEffectId} effect={effect} />
                ))}
              </div>
            ) : null}

            {confirmationContent}
            <footer className="spell-cast-dialog__actions">
              <button type="button" onClick={onClose}>Cancel</button>
              <button type="button" disabled={busy} onClick={() => void preview()}>
                {busy ? "Recalculating…" : "Refresh Preview"}
              </button>
              <button
                type="button"
                className="spell-cast-dialog__primary"
                disabled={busy || previewDirty || !plan.ready}
                onClick={() => void execute()}
              >
                {confirmationLabel ?? `Roll · Spend ${Math.min(plan.finalManaCost, plan.currentMana)} Mana`}
              </button>
            </footer>
          </>
        ) : null}
      </div>
    </div>
  );
}
