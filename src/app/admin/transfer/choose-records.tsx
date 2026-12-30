"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import type { ChoiceArea, Picks, ReviewArea, TransferReport, TransferStatus } from "@/platform/transfer/model";
import { Notice, styles } from "@/platform/ui/parts";
import own from "./choose-records.module.css";

const number = (value = 0) => value.toLocaleString("en-US");
type Ticked = Record<string, Set<string>>;
const asPicks = (ticked: Ticked): Picks => Object.fromEntries(Object.entries(ticked).filter(([, keys]) => keys.size).map(([area, keys]) => [area, [...keys].sort()]));

/** Tick single records or whole areas, see what they need, then bring them. */
export function ChooseRecords({ report, review, busy, begin }: {
  report: TransferReport; review: TransferStatus | null; busy: boolean;
  begin: (command: "review" | "choose", options: { picks: Picks; leaveBehind?: boolean; confirmation?: string }) => void;
}) {
  const [areas, setAreas] = useState<ChoiceArea[] | null>(null), [problem, setProblem] = useState("");
  const [ticked, setTicked] = useState<Ticked>({}), [open, setOpen] = useState<string | null>(null);
  const [asked, setAsked] = useState(""), [leave, setLeave] = useState(false), [typed, setTyped] = useState("");
  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/admin/transfer?records", { cache: "no-store", signal: stop.signal }).then(async response => {
      const data = await response.json() as { areas?: ChoiceArea[] | null; message?: string };
      if (!data.areas) throw new Error(data.message ?? "Check this copy again to see what’s in it.");
      setAreas(data.areas);
    }).catch(error => { if (!stop.signal.aborted) setProblem(error instanceof SyntaxError ? "The list didn’t load. Reload this page." : error.message); });
    return () => stop.abort();
  }, []);

  if (problem) return <Notice tone="warn">{problem}</Notice>;
  if (!areas) return <p className={styles.quiet}>Loading the list…</p>;

  const picks = asPicks(ticked), signature = JSON.stringify(picks), chosen = areas.filter(area => ticked[area.id]?.size);
  const current = asked === signature ? review : null, answer = current?.state === "done" ? current.report?.review : undefined;
  const made = Object.entries(report.madeHere ?? {}), first = !!report.firstTime;
  const tick = (area: string, keys: string[], on: boolean) => setTicked(before => {
    const next = new Set(before[area]);
    for (const key of keys) if (on) next.add(key); else next.delete(key);
    return { ...before, [area]: next };
  });

  return <div className={styles.stack}>
    <p>{first ? "Tick a whole row, or open it and tick single records. Anything they need comes along, such as the Skills a Race uses." : "Tick what to add. What’s here already stays, and your edits here are never replaced."}</p>
    <ul className={own.areas}>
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
    </ul>

    <div className={styles.row}>
      <button type="button" className={`${styles.button} ${answer ? "" : styles.primary}`} disabled={!chosen.length || busy} onClick={() => { setAsked(signature); setTyped(""); begin("review", { picks }); }}>
        {current?.state === "running" ? "Working it out…" : "See what this brings"}</button>
      <span className={styles.quiet} role="status">{chosen.length ? chosen.map(area => `${area.label}: ${number(ticked[area.id].size)}`).join(", ") : "Nothing ticked yet."}</span>
    </div>
    {current?.state === "failed" && <Notice tone="bad"><p style={{ whiteSpace: "pre-line" }}>{current.message}</p></Notice>}

    {answer && <>
      <Review areas={answer} first={first} />
      {first && <Notice>
        <p>This is your first transfer, so the site starts over from what you bring. The libraries here now, including the starter set, move to a recovery copy. Areas you leave out start empty, and you can add them later.</p>
        <p style={{ marginTop: ".4rem" }}>You stay signed in. Your account, password, settings and Shop stay, and Undo puts everything back.</p>
      </Notice>}
      {first && made.length > 0 && <label className={styles.check}><input type="checkbox" checked={leave} onChange={event => setLeave(event.target.checked)} />
        <span>Leave what was made on this site behind<small>{made.map(([name, count]) => `${number(count)} ${name}`).join(", ")}. They stay in the recovery copy.</small></span></label>}
      <div className={styles.toolbar} style={{ marginBottom: 0 }}>
        <label className={styles.field}>Type BRING THESE to confirm<input value={typed} onChange={event => setTyped(event.target.value)} autoComplete="off" /></label>
        <button type="button" className={`${styles.button} ${styles.primary}`} disabled={busy || typed !== "BRING THESE" || (first && made.length > 0 && !leave)}
          onClick={() => begin("choose", { picks, leaveBehind: leave, confirmation: typed })}>Bring these</button>
      </div>
    </>}
  </div>;
}

function Records({ area, ticked, busy, tick }: { area: ChoiceArea; ticked?: Set<string>; busy: boolean; tick: (keys: string[], on: boolean) => void }) {
  const [search, setSearch] = useState(""), wanted = useDeferredValue(search.trim().toLowerCase());
  const found = useMemo(() => wanted ? area.records.filter(record => `${record.name} ${record.detail}`.toLowerCase().includes(wanted)) : area.records, [area, wanted]);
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

function Review({ areas, first }: { areas: ReviewArea[]; first: boolean }) {
  const along = areas.filter(area => area.along);
  return <>
    <div className={styles.tableWrap} role="region" aria-label="What this brings" tabIndex={0}><table className={styles.table}>
      <thead><tr><th scope="col">Area</th><th scope="col" data-align="right">You ticked</th><th scope="col" data-align="right">Comes along</th><th scope="col" data-align="right">{first ? "Left out" : "Not ticked"}</th></tr></thead>
      <tbody>{areas.filter(area => area.total).map(area => <tr key={area.id}><td>{area.label}</td><td data-align="right">{number(area.chosen)}</td><td data-align="right">{number(area.along)}</td><td data-align="right">{number(area.total - area.chosen - area.along)}</td></tr>)}</tbody>
    </table></div>
    {along.length > 0 && <details className={styles.details}><summary>What comes along, and why</summary>
      <div className={styles.stack}>{along.map(area => <div key={area.id}>
        <h3>{area.label}</h3>
        <ul className={own.reasons}>{area.examples.map((example, index) => <li key={index}>{example.name}{example.because && <span className={styles.quiet}> for {example.because}</span>}</li>)}</ul>
        {area.along > area.examples.length && <p className={styles.quiet}>and {number(area.along - area.examples.length)} more</p>}
      </div>)}</div>
    </details>}
  </>;
}
