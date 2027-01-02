"use client";

import { useRef, useState } from "react";
import { durabilityText, type Durability } from "@/features/durability/rules";
import { setOwnedDurabilityAction } from "./owner-inventory-actions";

type Props = { characterId: number; itemId: number; instanceId: number | null; name: string; durability: Durability; disabled: boolean; onComplete: () => void | Promise<void> };

/** The G.O.D. says what one weapon or piece of armor has left: a repair, or a ruling. */
export function DurabilityControl({ characterId, itemId, instanceId, name, durability, disabled, onComplete }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(form: FormData) {
    setBusy(true); setError(null);
    try {
      await setOwnedDurabilityAction({ characterId, itemId, instanceId, left: Number(form.get("left")), reason: String(form.get("reason") ?? "") });
      dialog.current?.close();
      await onComplete();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "The Durability could not be changed."); }
    finally { setBusy(false); }
  }

  return <>
    <button type="button" className="st-button" disabled={disabled || busy} aria-label={`Set the Durability of ${name}`} onClick={() => { setError(null); dialog.current?.showModal(); }}>Durability</button>
    <dialog ref={dialog} className="character-inventory-dialog" aria-label={`Durability of ${name}`} onCancel={event => { if (busy) event.preventDefault(); }}>
      <form onSubmit={event => { event.preventDefault(); void save(new FormData(event.currentTarget)); }}>
        <h3>Durability of {name}</h3>
        <p>It has {durabilityText(durability)}. {durability.of} is as good as new, and at 0 it is broken.{instanceId === null ? " This changes one piece. It is listed on its own from then on." : ""}</p>
        <label className="st-field"><span>Durability it has now</span><input className="st-control" name="left" type="number" min={0} max={durability.of} step={1} required defaultValue={durability.left} disabled={busy} /></label>
        <label className="st-field"><span>Reason for the record</span><input className="st-control" name="reason" maxLength={600} required placeholder="Repaired by a smith" disabled={busy} /></label>
        {error ? <p className="character-feedback is-error" role="alert">{error}</p> : null}
        <footer><button type="button" className="st-button" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button><button type="submit" className="st-button is-primary" disabled={disabled || busy}>{busy ? "Working…" : "Set Durability"}</button></footer>
      </form>
    </dialog>
  </>;
}
