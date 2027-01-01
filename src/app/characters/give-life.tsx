"use client";

import { useState } from "react";

import type { GiveLifeForManaCommand, LifeToGive } from "@/features/active-state/active-mana-service";
import { MANA_FOR_LIFE, type LifeKind } from "@/features/active-state/life-for-mana";
import type { CharacterMagicSystem } from "@/features/characters/character-rules";

import { giveLifeAction, readLifeToGive } from "./active-mana-actions";

import "./give-life.css";

const points = (kind: LifeKind, amount: number) => kind === "constitution"
  ? `${amount} ${amount === 1 ? "point" : "points"} of Constitution`
  : `${amount} ${amount === 1 ? "hit point" : "hit points"}`;

/** Trades hit points or Constitution for Mana, with what it will cost in view before anything is given. */
export function GiveLife({ characterId, disabled = false, give = giveLifeAction, onGiven }: {
  characterId: number;
  disabled?: boolean;
  give?: (command: GiveLifeForManaCommand) => Promise<unknown>;
  onGiven: () => void | Promise<void>;
}) {
  const [life, setLife] = useState<LifeToGive | null>(null);
  const [kind, setKind] = useState<LifeKind>("hit-points");
  const [amount, setAmount] = useState("1");
  const [system, setSystem] = useState<CharacterMagicSystem | "">("");
  const [asking, ask] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function load() {
    setBusy(true);
    try {
      setLife(await readLifeToGive(characterId));
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Try again in a moment." });
    } finally {
      setBusy(false);
    }
  }

  const pool = life?.mana.pools.find((entry) => entry.system === system) ?? life?.mana.pools[0];
  const most = Math.floor((kind === "constitution" ? life?.constitution : life?.hitPointsLeft) ?? 0);
  const number = Number(amount);
  const valid = Number.isSafeInteger(number) && number > 0 && number <= most;
  const mana = number * MANA_FOR_LIFE[kind];

  async function confirm() {
    if (!pool || !valid || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await give({ characterId, system: pool.system, kind, amount: number });
      setMessage({ error: false, text: `${points(kind, number)} became ${mana} ${pool.system} Mana.` });
      setLife(await readLifeToGive(characterId));
      await onGiven();
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Nothing was given. Try again." });
    } finally {
      ask(false);
      setBusy(false);
    }
  }

  return <details className="give-life" onToggle={(event) => { if (event.currentTarget.open) void load(); }}>
    <summary>Give life for Mana</summary>
    <p>A hit point gives {MANA_FOR_LIFE["hit-points"]} Mana. It comes off your total, and only time heals it. A point of Constitution gives {MANA_FOR_LIFE.constitution} Mana and is gone for good, from your Constitution and from its maximum.</p>
    {message ? <p role={message.error ? "alert" : "status"}>{message.text}</p> : null}
    {life && !pool ? <p>There is no Mana to add to. A Character needs a magic Skill first.</p> : null}
    {life && pool ? <fieldset disabled={disabled || busy}>
      <label>
        <span>Give</span>
        <select value={kind} onChange={(event) => { setKind(event.target.value as LifeKind); ask(false); }}>
          <option value="hit-points">Hit points</option>
          {life.constitution !== null ? <option value="constitution">Constitution, for good</option> : null}
        </select>
      </label>
      <label>
        <span>How many</span>
        <input type="number" min={1} max={Math.max(1, most)} step={1} value={amount} onChange={(event) => { setAmount(event.target.value); ask(false); }} />
      </label>
      {life.mana.pools.length > 1 ? <label>
        <span>Mana for</span>
        <select value={pool.system} onChange={(event) => { setSystem(event.target.value as CharacterMagicSystem); ask(false); }}>
          {life.mana.pools.map((entry) => <option key={entry.system} value={entry.system}>{entry.system}</option>)}
        </select>
      </label> : null}
      {valid ? <p>
        {kind === "constitution"
          ? `Constitution ${life.constitution} → ${life.constitution! - number}. Hit points drop with it.`
          : `Hit points left ${life.hitPointsLeft} → ${life.hitPointsLeft! - number}.${life.hitPointsLeft === number ? " You fall unconscious." : ""}`}
        {` ${pool.system} Mana ${pool.currentMana} → ${pool.currentMana + mana}.`}
      </p> : <p>You can give up to {points(kind, most)}.</p>}
      {asking
        ? <div role="alertdialog" aria-label="Confirm giving life for Mana">
            <strong>Give {points(kind, number)}{kind === "constitution" ? " for good" : ""}?</strong>
            <button type="button" onClick={() => void confirm()}>Yes, give it</button>
            <button type="button" onClick={() => ask(false)}>Cancel</button>
          </div>
        : <button type="button" disabled={!valid} onClick={() => ask(true)}>Give {valid ? points(kind, number) : "life"}</button>}
    </fieldset> : null}
  </details>;
}
