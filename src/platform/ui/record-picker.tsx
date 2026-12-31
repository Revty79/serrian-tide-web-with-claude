"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { styles } from "./parts";
import own from "./record-picker.module.css";

export type PickArea = { id: string; label: string; note?: string; records: { key: string; name: string; detail?: string; here?: boolean }[] };
export type Ticked = Record<string, Set<string>>;
const number = (value: number) => value.toLocaleString("en-US");

/** Tick a whole row, or open it and tick single records. */
export function RecordPicker({ areas, ticked, busy = false, onChange }: { areas: PickArea[]; ticked: Ticked; busy?: boolean; onChange: (ticked: Ticked) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const tick = (area: string, keys: string[], on: boolean) => {
    const next = new Set(ticked[area]);
    for (const key of keys) if (on) next.add(key); else next.delete(key);
    onChange({ ...ticked, [area]: next });
  };
  return <ul className={own.areas}>
    {areas.filter(area => area.records.length).map(area => {
      const count = ticked[area.id]?.size ?? 0, all = count === area.records.length, shown = open === area.id;
      return <li key={area.id}>
        <div className={own.area}>
          <label className={styles.check}>
            <input type="checkbox" checked={all} disabled={busy} ref={box => { if (box) box.indeterminate = count > 0 && !all; }} onChange={event => tick(area.id, area.records.map(record => record.key), event.target.checked)} />
            <span>{area.label}{area.note && <small>{area.note}</small>}</span>
          </label>
          <span className={count ? own.some : styles.quiet}>{count ? `${number(count)} of ${number(area.records.length)}` : number(area.records.length)}</span>
          <button type="button" className={`${styles.button} ${styles.small}`} aria-expanded={shown} aria-label={`${shown ? "Close" : "Pick from"} ${area.label}`} onClick={() => setOpen(shown ? null : area.id)}>{shown ? "Close" : "Pick"}</button>
        </div>
        {shown && <Records area={area} ticked={ticked[area.id]} busy={busy} tick={(keys, on) => tick(area.id, keys, on)} />}
      </li>;
    })}
  </ul>;
}

function Records({ area, ticked, busy, tick }: { area: PickArea; ticked?: Set<string>; busy: boolean; tick: (keys: string[], on: boolean) => void }) {
  const [search, setSearch] = useState(""), wanted = useDeferredValue(search.trim().toLowerCase());
  const found = useMemo(() => wanted ? area.records.filter(record => `${record.name} ${record.detail ?? ""}`.toLowerCase().includes(wanted)) : area.records, [area, wanted]);
  const keys = found.map(record => record.key), every = found.length > 0 && keys.every(key => ticked?.has(key));
  return <div className={own.picker}>
    <div className={own.find}>
      <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name" aria-label={`Search ${area.label}`} />
      <button type="button" className={`${styles.button} ${styles.small}`} disabled={!found.length || busy} onClick={() => tick(keys, !every)}>{every ? "Untick" : "Tick"} {!wanted ? "all" : found.length === 1 ? "this one" : `these ${number(found.length)}`}</button>
    </div>
    {found.length ? <ul className={own.records} aria-label={area.label}>
      {found.map(record => <li key={record.key}><label>
        <input type="checkbox" checked={ticked?.has(record.key) ?? false} disabled={busy} onChange={event => tick([record.key], event.target.checked)} />
        <span>{record.name}{(record.detail || record.here) && <small>{[record.here && "here already", record.detail].filter(Boolean).join(", ")}</small>}</span>
      </label></li>)}
    </ul> : <p className={styles.quiet}>Nothing matches “{search}”.</p>}
  </div>;
}
