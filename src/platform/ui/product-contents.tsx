"use client";

import { useState } from "react";
import { CONTENTS_LIMIT } from "@/platform/store/record-kinds";
import type { ChoiceGroup } from "@/platform/store/record-kinds";
import type { ActionResult } from "../action";
import { ActionForm, Submit } from "./action-form";
import styles from "./platform.module.css";
import shop from "./shop.module.css";

type Action = (previous: ActionResult | null, form: FormData) => Promise<ActionResult>;

/** Everything a creator has made, to tick and add to a product in one go. */
export function ContentsPicker({ action, productId, groups, included }: { action: Action; productId: string; groups: ChoiceGroup[]; included: number }) {
  const [open, setOpen] = useState(() => (groups.find(group => group.choices.length) ?? groups[0]).id), [search, setSearch] = useState(""), [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const group = groups.find(entry => entry.id === open)!, words = search.trim().toLowerCase();
  const shown = group.choices.filter(choice => !words || `${choice.name} ${choice.note}`.toLowerCase().includes(words)), free = shown.filter(choice => !choice.blocked);
  // What was added leaves the lists, so only what is still there counts.
  const picked = groups.flatMap(entry => entry.choices).filter(choice => chosen.has(choice.value)), all = free.length > 0 && free.every(choice => chosen.has(choice.value));
  const mark = (values: string[], on: boolean) => setChosen(before => { const next = new Set(before); for (const value of values) if (on) next.add(value); else next.delete(value); return next; });
  return <ActionForm action={action} className={shop.picker}>
    <input type="hidden" name="id" value={productId} />
    {picked.map(choice => <input key={choice.value} type="hidden" name="add" value={choice.value} />)}
    <div className={shop.kinds} role="group" aria-label="Your creations">{groups.map(entry => { const count = entry.choices.filter(choice => chosen.has(choice.value)).length; return <button key={entry.id} type="button" aria-pressed={entry.id === open} onClick={() => { setOpen(entry.id); setSearch(""); }}>{entry.label} <span>{count ? `${count} of ${entry.choices.length}` : entry.choices.length}</span></button>; })}</div>
    {group.choices.length ? <>
      <div className={shop.find}>
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} placeholder={`Search ${group.label.toLowerCase()}`} aria-label={`Search ${group.label.toLowerCase()}`} />
        <label className={styles.check}><input type="checkbox" checked={all} disabled={!free.length} onChange={event => mark(free.map(choice => choice.value), event.target.checked)} /><span>{words ? `All ${free.length} found` : `All ${free.length}`}</span></label>
      </div>
      {shown.length ? <ul className={shop.choices}>{shown.map(choice => <li key={choice.value}><label><input type="checkbox" checked={chosen.has(choice.value)} disabled={!!choice.blocked} onChange={event => mark([choice.value], event.target.checked)} /><span>{choice.name}</span><small>{choice.blocked ?? choice.note}</small></label></li>)}</ul> : <p className={styles.empty}>Nothing matches.</p>}
    </> : <p className={styles.empty}>{group.empty}</p>}
    <div className={styles.row}><Submit tone="primary" disabled={!picked.length || included + picked.length > CONTENTS_LIMIT}>{picked.length ? `Add ${picked.length} to this product` : "Add to this product"}</Submit>
      {picked.length > 0 && <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => setChosen(new Set())}>Clear</button>}
      <span className={styles.quiet}>{included + picked.length > CONTENTS_LIMIT ? `A product can include up to ${CONTENTS_LIMIT} things.` : "Choose one or as many as you like, from any of these lists."}</span></div>
  </ActionForm>;
}

/** What is in the product now, to take things out again. */
export function ContentsEditor({ action, productId, entries }: { action: Action; productId: string; entries: { value: string; name: string; kind: string; detail: string }[] }) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set()), picked = entries.filter(entry => chosen.has(entry.value));
  return <ActionForm action={action} className={shop.picker}>
    <input type="hidden" name="id" value={productId} />
    {picked.map(entry => <input key={entry.value} type="hidden" name="remove" value={entry.value} />)}
    <ul className={shop.choices}>{entries.map(entry => <li key={entry.value}><label><input type="checkbox" checked={chosen.has(entry.value)} onChange={event => setChosen(before => { const next = new Set(before); if (event.target.checked) next.add(entry.value); else next.delete(entry.value); return next; })} /><span>{entry.name}</span><small>{entry.detail}</small><span className={styles.badge} data-tone="violet">{entry.kind}</span></label></li>)}</ul>
    <div className={styles.row}><Submit small disabled={!picked.length} confirm={picked.length ? `Take ${picked.length === 1 ? "this" : `these ${picked.length}`} out?` : undefined}>Remove</Submit><span className={styles.quiet}>{picked.length ? "" : "Tick what you want to take out."}</span></div>
  </ActionForm>;
}
