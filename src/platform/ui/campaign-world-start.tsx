"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { worldAccountApi } from "@/features/worlds/client-api";
import { continuityClassifications, type SourceReleaseChoice } from "@/features/worlds/world-continuity";
import { yearLabel } from "@/features/worlds/history";
import { yearSchema } from "@/features/worlds/world-year";
import type { StartCheck, WorldFill, WorldStart } from "../worlds/library";
import styles from "./world-library.module.css";

type Source = { id: string; name: string; ownerName: string; owned: boolean; primaryTimelineId: string; primaryTimelineName: string };
type Choices = { ready: boolean; releases: SourceReleaseChoice[]; hasMore: boolean; sources: Source[]; sourcesHaveMore: boolean };
type Details = Omit<WorldStart, "requestId" | "startingYear" | "divergenceYear"> & { startingYear: string; divergenceYear: string };
export type WorldPick = { id: string; name: string; fill: WorldFill };
const message = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Try again.";
const blank: Details = { worldId: "", timelineId: "", releaseId: null, name: "", description: "", classification: "primary", startingYear: "", divergenceYear: "", divergenceEvent: "", home: true, protectedContent: false };
const yearOf = (text: string) => { if (!text.trim()) return null; const parsed = yearSchema.safeParse(Number(text)); return parsed.success ? parsed.data : undefined; };

/** The first choice of a new Campaign. A World is never required. Picking one fills in what exists there. */
export function CampaignWorldStart({ actorId, initialWorldId, onPick, onReady }: {
  actorId: string; initialWorldId?: string; onPick: (pick: WorldPick | null) => void; onReady: (ready: boolean) => void;
}) {
  const api = useCallback(<T,>(url: string, body?: unknown, signal?: AbortSignal) => worldAccountApi<T>(actorId, url, body ? "POST" : "GET", body, signal), [actorId]);
  const [choices, setChoices] = useState<Choices>(), [search, setSearch] = useState(""), [offset, setOffset] = useState(0), [timelines, setTimelines] = useState<{ id: string; name: string }[]>([]);
  const [details, setDetails] = useState(blank), [requestId, setRequestId] = useState(""), [fill, setFill] = useState<WorldFill>(), [check, setCheck] = useState<StartCheck>();
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const running = useRef<AbortController>(null), committedYear = useRef("");
  const options = [...new Map([...(choices?.sources ?? []).map(row => [row.id, { id: row.id, name: row.name, owner: row.owned ? "" : row.ownerName }] as const), ...(choices?.releases ?? []).map(row => [row.worldId, { id: row.worldId, name: row.name, owner: row.ownerName }] as const)].toReversed()).values()].sort((a, b) => a.name.localeCompare(b.name));
  const source = choices?.sources.find(row => row.id === details.worldId), versions = choices?.releases.filter(row => row.worldId === details.worldId && row.timelineId === details.timelineId) ?? [];
  const year = yearOf(details.startingYear), divergence = yearOf(details.divergenceYear), named = options.find(row => row.id === details.worldId)?.name ?? "This World";
  const ready = !details.worldId || !busy && !error && !!check && !check.problems.length && !!details.name.trim() && year !== undefined && divergence !== undefined;
  useEffect(() => { onReady(ready); }, [ready, onReady]);

  /** Reads what exists there and tries the copy, so a problem shows now instead of after the whole form. */
  async function read(next: Details, name: string) {
    running.current?.abort();
    const controller = new AbortController(), startingYear = yearOf(next.startingYear) ?? null; running.current = controller;
    committedYear.current = next.startingYear; setBusy(true); setError(""); setCheck(undefined);
    try {
      const [filled, checked] = await Promise.all([
        api<WorldFill>(`/api/worlds/campaign-start?world=${next.worldId}&timeline=${next.timelineId}${startingYear === null ? "" : `&year=${startingYear}`}`, undefined, controller.signal),
        api<StartCheck>("/api/worlds/campaign-start", { ...next, requestId: crypto.randomUUID(), startingYear, divergenceYear: null, name: next.name.trim() || name }, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setFill(filled); setCheck(checked); onPick({ id: next.worldId, name, fill: filled }); setBusy(false);
    } catch (reason) { if (!controller.signal.aborted) { setError(message(reason)); setBusy(false); } }
  }
  function choose(id: string, from = choices) {
    const own = from?.sources.find(row => row.id === id), release = from?.releases.find(row => row.worldId === id && row.primary) ?? from?.releases.find(row => row.worldId === id);
    running.current?.abort(); setFill(undefined); setCheck(undefined); setError(""); setBusy(false); setTimelines([]);
    if (!own && !release) { setDetails(blank); onPick(null); return; }
    const name = own?.name ?? release!.name, next: Details = { ...blank, worldId: id, timelineId: own?.primaryTimelineId ?? release!.timelineId, releaseId: own ? null : release!.id, name, startingYear: details.startingYear };
    setDetails(next); setRequestId(crypto.randomUUID()); void read(next, name);
    if (own) api<{ timelines: typeof timelines }>(`/api/worlds/source-releases?worldId=${id}&timelines=1`).then(value => setTimelines(value.timelines), () => {});
    else setTimelines([...new Map(from!.releases.filter(row => row.worldId === id).map(row => [row.timelineId, { id: row.timelineId, name: row.timelineName }])).values()]);
  }
  /** Changes that decide what the Campaign copies are read again at once. */
  function reread(change: Partial<Details>) { const next = { ...details, ...change }; setDetails(next); void read(next, named); }
  const find = async (words: string, page: number) => { setError(""); try { setChoices(await api<Choices>(`/api/worlds/source-releases?search=${encodeURIComponent(words)}&offset=${page}`)); setOffset(page); } catch (reason) { setError(message(reason)); } };
  const first = useRef(choose); useEffect(() => { first.current = choose; });
  useEffect(() => {
    let live = true;
    // The World this page was opened for may be past the first page of a long list.
    api<Choices>("/api/worlds/source-releases").then(async value => {
      const found = !initialWorldId || value.sources.some(row => row.id === initialWorldId) ? null : await api<Choices>(`/api/worlds/source-releases?worldId=${encodeURIComponent(initialWorldId)}`).catch(() => null);
      if (!live) return;
      const all = found ? { ...value, sources: [...value.sources, ...found.sources], releases: [...value.releases, ...found.releases.filter(row => !value.releases.some(old => old.id === row.id))] } : value;
      setChoices(all); if (initialWorldId) first.current(initialWorldId, all);
    }, reason => { if (live) setError(message(reason)); });
    return () => { live = false; running.current?.abort(); };
  }, [api, initialWorldId]);

  const lists = fill?.lists, facts = lists && [lists.races.length && `${lists.races.length} ${lists.races.length === 1 ? "Race" : "Races"}${lists.playableRaces.length ? ` (${lists.playableRaces.length} playable)` : ""}`, lists.creatures.length && `${lists.creatures.length} ${lists.creatures.length === 1 ? "Creature" : "Creatures"}`, lists.items.length && `${lists.items.length.toLocaleString("en-US")} ${lists.items.length === 1 ? "item" : "items"}`, lists.systems.length && `${lists.systems.length} ${lists.systems.length === 1 ? "system" : "systems"}`].filter(Boolean).join(", ");
  const paged = choices?.hasMore || choices?.sourcesHaveMore || offset > 0 || !!search;
  const start: WorldStart | null = details.worldId && ready ? { ...details, requestId, startingYear: year ?? null, divergenceYear: divergence ?? null } : null;
  return <section className={`campaign-section st-card ${styles.start}`} aria-labelledby="campaign-world-title">
    <div><h2 id="campaign-world-title">World</h2><p className={styles.quiet}>Pick a World first and the rest of this page starts with what exists there. A Campaign doesn’t need one.</p></div>
    <input type="hidden" name="worldStart" value={start ? JSON.stringify(start) : ""} />
    {paged && <div className={styles.row}><label className="st-field">Find a World<input className="st-control" type="search" maxLength={160} value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void find(search, 0); } }} /></label>
      <button type="button" className="st-button is-secondary" onClick={() => find(search, 0)}>Find</button>
      {offset > 0 && <button type="button" className="st-button is-secondary" onClick={() => find(search, Math.max(0, offset - 50))}>Previous Worlds</button>}
      {(choices?.hasMore || choices?.sourcesHaveMore) && <button type="button" className="st-button is-secondary" onClick={() => find(search, offset + 50)}>More Worlds</button>}</div>}
    <div className={styles.fields}>
      <label className="st-field">Where it’s set<select className="st-control" value={details.worldId} disabled={!choices?.ready} onChange={event => choose(event.target.value)}>
        <option value="">No World</option>{options.map(row => <option key={row.id} value={row.id}>{row.name}{row.owner && ` · by ${row.owner}`}</option>)}
        {details.worldId && !options.some(row => row.id === details.worldId) && <option value={details.worldId}>{details.name}</option>}</select></label>
      {details.worldId && <>
        {timelines.length > 1 && <label className="st-field">Timeline<select className="st-control" value={details.timelineId} onChange={event => reread({ timelineId: event.target.value, releaseId: source ? null : choices!.releases.find(row => row.worldId === details.worldId && row.timelineId === event.target.value)!.id })}>{timelines.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
        <label className="st-field">Starting World year (optional)<input className="st-control" type="number" step="1" value={details.startingYear} aria-describedby="campaign-world-year" onChange={event => setDetails({ ...details, startingYear: event.target.value })} onBlur={() => { if (details.startingYear !== committedYear.current && year !== undefined) reread({}); }} /></label>
      </>}
    </div>
    {choices && !choices.ready && <p className={styles.quiet}>Worlds can’t be used for Campaigns until the site’s database is updated. You can still create a Campaign without one.</p>}
    {details.worldId && <>
      <p id="campaign-world-year" className={styles.quiet}>{year === undefined ? "Enter a whole year, or leave it empty." : "With a starting year, things that first appear later or are already gone are left out."}</p>
      {busy && <p role="status" className={styles.quiet}>Reading {named}…</p>}
      {error && <p role="alert" className={styles.problem}>{error} <button type="button" className="st-button is-secondary" onClick={() => read(details, named)}>Try again</button></p>}
      {!!check?.problems.length && <div role="alert" className={styles.problem}><p>{named} can’t be used for a Campaign yet. {check.problems.join(" ")}</p><p>Fix that in the World, or choose another World or No World.</p></div>}
      {fill && !busy && !error && <p role="status" className={styles.good}>{lists ? <>{facts ? `Filled in from ${named}: ${facts}.` : `Nothing on ${named}’s list is available to you for this start.`}{fill.notYet > 0 && ` ${fill.notYet} more ${fill.notYet === 1 ? "isn’t" : "aren’t"} there${year == null ? "" : ` in Year ${yearLabel(year)}`}.`} Change anything below. The World itself stays as it is.</>
        : <>{named} doesn’t list what exists there yet, so every library below is open.{source?.owned && <> <Link href={`/worlds/${details.worldId}?tab=library`} target="_blank" rel="noopener">Make its list (opens a new tab)</Link></>}</>}</p>}
      <details className={styles.more}><summary>More about this Campaign’s World</summary>
        <p className={styles.quiet}>The Campaign gets its own copy of the World. What happens in play never changes the original, and later changes to the original don’t arrive by themselves.</p>
        <div className={styles.fields}>
          <label className="st-field">Name of the copy<input className="st-control" maxLength={160} value={details.name} onChange={event => setDetails({ ...details, name: event.target.value })} /></label>
          <label className="st-field">Kind of history<select className="st-control" value={details.classification} onChange={event => setDetails({ ...details, classification: event.target.value as Details["classification"] })}>{Object.entries(continuityClassifications).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="st-field">Version to copy<select className="st-control" value={details.releaseId ?? ""} onChange={event => reread({ releaseId: event.target.value || null })}>{source && <option value="">As it is now</option>}{versions.map(row => <option key={row.id} value={row.id}>{new Date(row.createdAt).toLocaleString()}{row.scope === "protected" && " · with hidden content"}</option>)}</select></label>
          <label className="st-field">Year it splits from the original (optional)<input className="st-control" type="number" step="1" value={details.divergenceYear} onChange={event => setDetails({ ...details, divergenceYear: event.target.value })} /></label>
          <label className={`st-field ${styles.wide}`}>Description (optional)<textarea className="st-control" rows={2} maxLength={4000} value={details.description} onChange={event => setDetails({ ...details, description: event.target.value })} /></label>
          <label className={`st-field ${styles.wide}`}>What made it split (optional)<textarea className="st-control" rows={2} maxLength={4000} value={details.divergenceEvent} onChange={event => setDetails({ ...details, divergenceEvent: event.target.value })} /></label>
        </div>
        <label className={styles.tick}><input type="checkbox" checked={details.home} onChange={event => setDetails({ ...details, home: event.target.checked })} /> Make this the Campaign’s home World</label>
        {source?.owned && !details.releaseId && <label className={styles.tick}><input type="checkbox" checked={details.protectedContent} onChange={event => reread({ protectedContent: event.target.checked })} /> Bring my hidden content too</label>}
      </details>
    </>}
    {!details.worldId && error && <p role="alert" className={styles.problem}>{error}</p>}
  </section>;
}

/** Above each part of the form: whether it shows the World's own list or the whole library. */
export function WorldScopeNote({ world, listed, what, everything, onChange }: { world: WorldPick | null; listed: boolean; what: string; everything: boolean; onChange: (everything: boolean) => void }) {
  if (!world?.fill.lists) return null;
  if (!listed) return <p className={styles.note}>{world.name} doesn’t list its {what} yet, so all of them are here.</p>;
  return <p className={styles.note}>{everything ? `Showing all ${what}.` : `Showing the ${what} of ${world.name}.`} <button type="button" onClick={() => onChange(!everything)}>{everything ? `Show only ${world.name}` : "Show everything"}</button></p>;
}
/** Asked only when picking a World would replace choices someone already made. */
export function KeepOrReplace({ world, onReplace, onKeep }: { world: string; onReplace: () => void; onKeep: () => void }) {
  return <div role="alert" className={styles.good}><p>You’ve already chosen some Races, Creatures, items or rules. Use {world}’s lists instead?</p><div className={styles.row}><button type="button" className="st-button is-primary" onClick={onReplace}>Use {world}’s lists</button><button type="button" className="st-button" onClick={onKeep}>Keep my choices</button></div></div>;
}
