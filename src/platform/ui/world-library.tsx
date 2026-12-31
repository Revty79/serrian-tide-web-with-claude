"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CalendarPlus, X } from "lucide-react";
import type { CampaignReferenceData } from "@/app/heavens/campaigns/actions";
import { CampaignCreatures } from "@/app/heavens/campaigns/campaign-creature-selector";
import { CampaignInventorySelector } from "@/app/heavens/campaigns/campaign-inventory-selector";
import { CampaignRaceSelector } from "@/app/heavens/campaigns/campaign-race-selector";
import { CampaignSkillSelector } from "@/app/heavens/campaigns/campaign-skill-selector";
import { formatTime, type DatingSystem } from "@/features/worlds/chronology";
import { worldApi } from "@/features/worlds/client-api";
import { chronologicalEntries, timeBounds, type EntryDraft, type EntryRecord, type HistoricalTime } from "@/features/worlds/history";
import { YEAR_LIMIT } from "@/features/worlds/world-year";
import { CONTENT_KINDS, type ContentKind, type ContentRecord, DEFAULT_WORDS, emptyLists, MOMENTS, type MomentKind, SYSTEMS, type WorldLists, worldListsSchema } from "../worlds/library";
import styles from "./world-library.module.css";

type View = { records: ContentRecord[]; lists: WorldLists | null; revision: number; hidden: number };
type Choices = { references: CampaignReferenceData; campaigns: { id: number; name: string }[]; shopItems: number[] };
type Props = {
  worldId: string; worldName: string; timelineId: string; review: boolean; ordinary: boolean; entries: EntryRecord[]; displaySystem: DatingSystem | null;
  canEdit: boolean; canDate: boolean; canHide: boolean; canStartCampaign: boolean;
  onDirty: (dirty: boolean) => void; onHistoryChanged: () => Promise<unknown>; onReadEntry: (id: string) => void;
};
const PAGE = 100, KIND_ORDER: ContentKind[] = ["race", "creature", "system", "item"];
const message = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Try again.";
const signature = (lists: WorldLists) => JSON.stringify({ ...lists, races: [...lists.races].sort(), playableRaces: [...lists.playableRaces].sort(), creatures: [...lists.creatures].sort(), items: [...lists.items].sort(), itemTags: [...lists.itemTags].sort(), systems: [...lists.systems].sort(), skillExclusions: lists.skillExclusions.map(row => row.pathKey).sort() });
const firstYear = (record: ContentRecord) => Math.min(Infinity, ...record.moments.flatMap(moment => timeBounds(moment.entry.time)?.[0] ?? []));

/** Everything that exists in a World, and when it came to be, was found or was lost. */
export function WorldLibrary(props: Props) {
  const { worldId, worldName, timelineId, review, ordinary, displaySystem, canEdit, canDate, onReadEntry } = props;
  const url = `/api/worlds/${worldId}/library`, address = `${url}?timeline=${timelineId}${review ? "&review=1" : ""}${ordinary ? "&ordinary=1" : ""}`;
  const [view, setView] = useState<View>(), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [query, setQuery] = useState(""), [kind, setKind] = useState<ContentKind | "">(""), [dated, setDated] = useState(false), [order, setOrder] = useState<"kind" | "name" | "date">("kind"), [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState(false), [dating, setDating] = useState<ContentRecord>(), [removing, setRemoving] = useState<number>();
  const load = () => worldApi<View>(address).then(setView);
  useEffect(() => {
    let live = true;
    worldApi<View>(address).then(value => { if (live) { setView(value); setError(""); } }, reason => { if (live) setError(message(reason)); });
    return () => { live = false; };
  }, [address]);

  const matches = useMemo(() => {
    const words = query.trim().toLowerCase(), found = (view?.records ?? []).filter(record => (!kind || record.kind === kind) && (!dated || record.moments.length) && (!words || record.name.toLowerCase().includes(words)));
    // They arrive by name. Races and Creatures come before hundreds of items unless someone asks for another order.
    const byKind = (a: ContentRecord, b: ContentRecord) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
    if (order === "name") return found;
    return found.toSorted((a, b) => { const first = firstYear(a), second = firstYear(b); return order === "date" && first !== second ? first - second : byKind(a, b); });
  }, [view, query, kind, dated, order]);
  const counts = useMemo(() => { const result = new Map<ContentKind, number>(); for (const record of view?.records ?? []) result.set(record.kind, (result.get(record.kind) ?? 0) + 1); return result; }, [view]);

  async function undate(id: number) {
    setRemoving(undefined); setNotice("");
    try { await worldApi(url, "POST", { action: "undate", id }); await load(); setNotice("Removed the date from this list. The History entry is still there."); } catch (reason) { setError(message(reason)); }
  }

  if (error && !view) return <p role="alert" className={styles.problem}>{error}</p>;
  if (!view) return <p role="status" className={styles.quiet}>Reading what exists here…</p>;
  if (editing) return <ListEditor {...props} url={url} saved={view.lists ?? emptyLists()} revision={view.revision} close={() => { setEditing(false); props.onDirty(false); }}
    done={async () => { setEditing(false); props.onDirty(false); setNotice("Saved what exists in this World."); await load().catch(reason => setError(message(reason))); }} />;

  return <section className={styles.library} aria-labelledby="world-library-title">
    <header className={styles.heading}>
      <div><h2 id="world-library-title">What exists in {worldName}</h2>
        <p className={styles.quiet}>The Races, Creatures, items and systems of this World. A new Campaign set here starts with them. Give anything a date to show on the timeline when it came to be or was found.</p></div>
      <div className={styles.row}>
        {canEdit && <button type="button" className="st-button is-primary" onClick={() => { setNotice(""); setError(""); setEditing(true); }}>{view.records.length ? "Edit the list" : "Choose what exists here"}</button>}
        {props.canStartCampaign && <Link className="st-button is-secondary" href={`/heavens/campaigns/new?world=${worldId}`}>Create a Campaign here</Link>}
      </div>
    </header>
    {error && <p role="alert" className={styles.problem}>{error}</p>}
    {notice && <p role="status" className={styles.good}>{notice}</p>}
    {!view.records.length ? <p className={styles.empty}>Nothing is listed yet, so a Campaign set here starts with every library open.{!canEdit && !review && !ordinary && " To change that, start editing this World first."}</p> : <>
      <div className={styles.filters}>
        <label className="st-field">Find<input className="st-control" type="search" value={query} placeholder="Find by name" onChange={event => { setQuery(event.target.value); setShown(PAGE); }} /></label>
        <label className="st-field">Show<select className="st-control" value={kind} onChange={event => { setKind(event.target.value as ContentKind | ""); setShown(PAGE); }}>
          <option value="">Everything ({view.records.length})</option>{(Object.keys(CONTENT_KINDS) as ContentKind[]).filter(key => counts.get(key)).map(key => <option key={key} value={key}>{CONTENT_KINDS[key]}s ({counts.get(key)})</option>)}</select></label>
        <label className="st-field">Order<select className="st-control" value={order} onChange={event => setOrder(event.target.value as typeof order)}><option value="kind">By kind</option><option value="name">By name</option><option value="date">By date on the timeline</option></select></label>
        <label className={styles.tick}><input type="checkbox" checked={dated} onChange={event => { setDated(event.target.checked); setShown(PAGE); }} /> Only with a date</label>
      </div>
      <div className={styles.scroll}><table className={styles.table}>
        <thead><tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col">On the timeline</th>{canDate && <th scope="col"><span className={styles.spoken}>Add a date</span></th>}</tr></thead>
        <tbody>{matches.slice(0, shown).map(record => <tr key={`${record.kind}:${record.recordId}`}>
          <th scope="row">{record.name}{record.note && <small>{record.note}</small>}</th>
          <td>{CONTENT_KINDS[record.kind]}{record.playable && <small>Playable</small>}</td>
          <td>{record.moments.map(({ id, what, entry }) => <span key={id} className={styles.moment} data-past={!entry.archived && entry.narrative !== "planned"}>
            <button type="button" title={`Read “${entry.title}”`} onClick={() => onReadEntry(entry.id)}><b>{MOMENTS[what]}</b> {formatTime(entry.time, displaySystem)}{entry.narrative === "planned" && " · Planned"}{entry.archived && " · Archived"}</button>
            {canDate && (removing === id ? <span className={styles.confirm}><button type="button" onClick={() => undate(id)}>Remove date</button><button type="button" onClick={() => setRemoving(undefined)}>Keep</button></span>
              : <button type="button" className={styles.close} aria-label={`Remove “${MOMENTS[what]}” from ${record.name}`} onClick={() => setRemoving(id)}><X size={13} /></button>)}
          </span>)}{!record.moments.length && <span className={styles.quiet}>Always there</span>}</td>
          {canDate && <td className={styles.add}><button type="button" aria-label={`Add a date for ${record.name}`} onClick={() => { setNotice(""); setDating(record); }}><CalendarPlus size={15} />Add a date</button></td>}
        </tr>)}</tbody>
      </table></div>
      {!matches.length && <p className={styles.empty}>Nothing matches.</p>}
      {matches.length > shown && <button type="button" className="st-button is-secondary" onClick={() => setShown(shown + PAGE)}>Show more ({matches.length - shown} left)</button>}
    </>}
    {view.hidden > 0 && <p className={styles.quiet}>{view.hidden} more {view.hidden === 1 ? "record is" : "records are"} on the list but not in your library.</p>}
    {dating && <DateDialog {...props} url={url} record={dating} worldName={worldName} close={() => setDating(undefined)}
      done={async () => { const { name } = dating; setDating(undefined); setNotice(`Added the date for ${name}. It’s in this World’s History too.`); await Promise.all([props.onHistoryChanged(), load()]).catch(reason => setError(message(reason))); }} />}
  </section>;
}

const PARTS = { races: "Races", creatures: "Creatures", items: "Items", rules: "Systems & Skills", currency: "Currency" } as const;
type Part = keyof typeof PARTS;
function ListEditor({ worldId, worldName, url, saved, revision, close, done, onDirty }: Props & { url: string; saved: WorldLists; revision: number; close: () => void; done: () => Promise<void> }) {
  const [choices, setChoices] = useState<Choices>(), [lists, change] = useState(saved), [part, setPart] = useState<Part>("races"), [search, setSearch] = useState("");
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false), [source, setSource] = useState(""), [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let live = true;
    worldApi<Choices>(`/api/worlds/${worldId}/library?choices=1`).then(value => { if (live) setChoices(value); }, reason => { if (live) setError(message(reason)); });
    return () => { live = false; };
  }, [worldId]);
  const dirty = signature(lists) !== signature(saved);
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  const set = (next: Partial<WorldLists>) => { setNotice(""); change(current => ({ ...current, ...next })); };
  const toggle = (list: number[], id: number) => list.includes(id) ? list.filter(entry => entry !== id) : [...list, id];
  function toggleRace(id: number) { const races = toggle(lists.races, id); set({ races, playableRaces: lists.playableRaces.filter(entry => races.includes(entry)) }); }
  async function copy() {
    setBusy(true); setError("");
    try { change(await worldApi<WorldLists>(`${url}?campaign=${source}`)); setNotice(`Copied from ${choices!.campaigns.find(row => String(row.id) === source)?.name}. Look it over, then save.`); } catch (reason) { setError(message(reason)); } finally { setBusy(false); }
  }
  async function save() {
    setError("");
    const checked = worldListsSchema.safeParse(lists);
    if (!checked.success) { setError(checked.error.issues[0].message); if (checked.error.issues[0].path[0] === "currency") setPart("currency"); return; }
    setBusy(true);
    try { await worldApi(url, "POST", { action: "save", revision, lists: checked.data }); await done(); } catch (reason) { setError(message(reason)); setBusy(false); }
  }
  const { currency } = lists, sizes: Record<Part, number> = { races: lists.races.length, creatures: lists.creatures.length, items: lists.items.length, rules: lists.systems.length, currency: currency.currencies.length };
  const unsold = choices?.shopItems.filter(id => !lists.items.includes(id)) ?? [];
  return <section className={styles.library} aria-labelledby="world-library-title">
    <header className={styles.heading}>
      <div><h2 id="world-library-title">Choose what exists in {worldName}</h2><p className={styles.quiet}>Leave a part empty to keep that whole library open to new Campaigns. Campaigns you already have don’t change.</p></div>
      {!!choices?.campaigns.length && <div className={styles.row}><label className="st-field">Start from one of your Campaigns<select className="st-control" value={source} onChange={event => setSource(event.target.value)}><option value="">Choose a Campaign</option>{choices.campaigns.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        <button type="button" className="st-button is-secondary" disabled={!source || busy} onClick={copy}>{sizes.races + sizes.creatures + sizes.items ? "Replace with its lists" : "Copy its lists"}</button></div>}
    </header>
    <nav className={styles.parts} aria-label="Parts of the list">{(Object.keys(PARTS) as Part[]).map(key => <button key={key} type="button" aria-pressed={part === key} onClick={() => setPart(key)}>{PARTS[key]}{sizes[key] > 0 && <span>{sizes[key]}</span>}</button>)}</nav>
    {!choices ? !error && <p role="status" className={styles.quiet}>Reading your libraries…</p> : <fieldset disabled={busy} className={styles.part}>
      {part === "races" && <>
        <label className="st-field">Find a Race<input className="st-control" type="search" value={search} placeholder="Find by name" onChange={event => setSearch(event.target.value)} /></label>
        <div className={styles.three}>
          <CampaignRaceSelector title="All Races" subtitle="Your library" races={choices.references.races} search={search} selectedIds={lists.races} onToggle={toggleRace} />
          <CampaignRaceSelector title="World Races" subtitle="They exist here" races={choices.references.races} search={search} availableIds={lists.races} selectedIds={lists.races} onToggle={toggleRace} />
          <CampaignRaceSelector title="Playable Races" subtitle="Players can choose them" races={choices.references.races} search={search} availableIds={lists.races} selectedIds={lists.playableRaces} onToggle={id => set({ playableRaces: toggle(lists.playableRaces, id) })} />
        </div>
        <div className={styles.row}><button type="button" className="st-button is-secondary" onClick={() => set({ races: choices.references.races.map(race => race.id) })}>Add every Race</button><button type="button" className="st-button is-secondary" disabled={!lists.races.length} onClick={() => set({ races: [], playableRaces: [] })}>Clear Races</button></div>
      </>}
      {part === "creatures" && <CampaignCreatures place="World" catalog={choices.references.creatures} campaign={null} selected={lists.creatures} change={creatures => set({ creatures })} />}
      {part === "items" && <>
        {unsold.length > 0 && <p className={styles.good}>{unsold.length} {unsold.length === 1 ? "item" : "items"} sold in this World’s shops {unsold.length === 1 ? "isn’t" : "aren’t"} on the list. <button type="button" className="st-button is-secondary" onClick={() => set({ items: [...lists.items, ...unsold] })}>Add {unsold.length === 1 ? "it" : "them"}</button></p>}
        <CampaignInventorySelector place="World" campaignId={null} tags={choices.references.tags} selectedTagIds={lists.itemTags} selectedItemIds={lists.items} onSelectedTagIdsChange={itemTags => set({ itemTags })} onSelectedItemIdsChange={items => set({ items })} />
      </>}
      {part === "rules" && <>
        <div className={styles.systems} role="group" aria-label="Systems in this World">{SYSTEMS.map(system => <label key={system} className={styles.tick}><input type="checkbox" checked={lists.systems.includes(system)} onChange={event => set({ systems: event.target.checked ? [...lists.systems, system] : lists.systems.filter(entry => entry !== system) })} /> {system}</label>)}</div>
        <CampaignSkillSelector library={choices.references.skillLibrary} allowedSystems={lists.systems.length ? lists.systems : SYSTEMS} exclusions={lists.skillExclusions} onChange={skillExclusions => set({ skillExclusions })} />
      </>}
      {part === "currency" && <>
        <label className="st-field">What people pay with<select className="st-control" value={currency.system} onChange={event => { const system = event.target.value as typeof currency.system; set({ currency: { system, currencies: system === "Credits" ? [] : currency.currencies.length ? currency.currencies : [{ name: "", description: "", creditsPerUnit: 1 }] } }); }}><option>Credits</option><option>Derived Currency</option></select></label>
        {currency.system === "Derived Currency" && <>{currency.currencies.map((row, index) => { const edit = (next: Partial<typeof row>) => set({ currency: { ...currency, currencies: currency.currencies.map((entry, at) => at === index ? { ...entry, ...next } : entry) } }); return <div key={index} className={styles.coin}>
          <label className="st-field">Name<input className="st-control" value={row.name} maxLength={200} onChange={event => edit({ name: event.target.value })} /></label>
          <label className="st-field">Worth in Credits<input className="st-control" type="number" min="0" step="any" value={Number.isFinite(row.creditsPerUnit) ? row.creditsPerUnit : ""} onChange={event => edit({ creditsPerUnit: event.target.valueAsNumber })} /></label>
          <label className="st-field">Description<input className="st-control" value={row.description} onChange={event => edit({ description: event.target.value })} /></label>
          <button type="button" className="st-button is-secondary" disabled={currency.currencies.length === 1} onClick={() => set({ currency: { ...currency, currencies: currency.currencies.filter((_, at) => at !== index) } })}>Remove</button>
        </div>; })}<button type="button" className="st-button is-secondary" onClick={() => set({ currency: { ...currency, currencies: [...currency.currencies, { name: "", description: "", creditsPerUnit: 1 }] } })}>Add a currency</button></>}
      </>}
    </fieldset>}
    <footer className={styles.bar}>
      {error ? <p role="alert" className={styles.problem}>{error}</p> : <p role="status" className={styles.quiet}>{notice || (leaving ? "Your changes aren’t saved." : dirty ? "Not saved yet." : "")}</p>}
      {leaving ? <><button type="button" className="st-button" onClick={() => setLeaving(false)}>Keep editing</button><button type="button" className="st-button is-danger" onClick={close}>Discard changes</button></>
        : <><button type="button" className="st-button" disabled={busy} onClick={() => dirty ? setLeaving(true) : close()}>Cancel</button><button type="button" className="st-button is-primary" disabled={busy || !choices || (!dirty && revision > 0)} onClick={save}>{busy ? "Working…" : "Save the list"}</button></>}
    </footer>
  </section>;
}

const WHEN = { known: "In a known year", approximate: "Around a year", window: "Sometime between two years", undated: "Nobody knows when" } as const;
function DateDialog({ url, worldName, timelineId, record, entries, displaySystem, canHide, close, done }: Props & { url: string; record: ContentRecord; close: () => void; done: () => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [what, setWhat] = useState<MomentKind>("appeared"), [existing, setExisting] = useState(""), [when, setWhen] = useState<keyof typeof WHEN>("known"), [from, setFrom] = useState(""), [to, setTo] = useState("");
  // Until they're edited, the words follow what happened.
  const [title, setTitle] = useState<string>(), [account, setAccount] = useState<string>(), [hide, setHide] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const words = DEFAULT_WORDS[what](record.name, worldName), used = new Set(record.moments.map(moment => moment.entry.id)), usable = chronologicalEntries(entries.filter(entry => !entry.archived && !used.has(entry.id)));
  const base = { version: 1, scale: "world-year" } as const;
  const time: HistoricalTime | null = when === "undated" ? { ...base, kind: "undated" } : from === "" || (when === "window" && to === "") ? null : when === "window" ? { ...base, kind: "window", startYear: Number(from), endYear: Number(to) } : { ...base, kind: when, year: Number(from) };
  async function submit(event: FormEvent) {
    event.preventDefault(); setError("");
    if (!existing && !time) { setError("Enter the year."); return; }
    if (time?.kind === "window" && time.startYear > time.endYear) { setError("The second year can’t be before the first."); return; }
    const draft: EntryDraft | undefined = existing ? undefined : { title: (title ?? words.title).trim(), account: (account ?? words.account).trim(), notes: "", time: time!, accuracy: "established", narrative: "recorded", eraIds: [], ...(canHide && hide ? { visibility: "protected" } : {}) };
    setBusy(true);
    try { await worldApi(url, "POST", { action: "date", kind: record.kind, recordId: record.recordId, what, timelineId, ...(existing ? { entryId: existing } : { draft }) }); await done(); } catch (reason) { setError(message(reason)); setBusy(false); }
  }
  const year = (label: string, value: string, set: (value: string) => void) => <label className="st-field">{label}<input className="st-control" type="number" step="1" min={-YEAR_LIMIT} max={YEAR_LIMIT} required value={value} onChange={event => set(event.target.value)} /></label>;
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="world-date-title" onClose={close} onCancel={event => { if (busy) event.preventDefault(); }}>
    <form onSubmit={submit}>
      <h2 id="world-date-title">Add a date for {record.name}</h2>
      <div className={styles.pair}>
        <label className="st-field">What happened<select className="st-control" value={what} onChange={event => setWhat(event.target.value as MomentKind)}>{(Object.keys(MOMENTS) as MomentKind[]).map(key => <option key={key} value={key}>{MOMENTS[key]}</option>)}</select></label>
        <label className="st-field">History entry<select className="st-control" value={existing} onChange={event => setExisting(event.target.value)}><option value="">Write a new one</option>{usable.map(entry => <option key={entry.id} value={entry.id}>{entry.title} · {formatTime(entry.time, displaySystem)}</option>)}</select></label>
      </div>
      {!existing && <>
        <div className={styles.pair}>
          <label className="st-field">When<select className="st-control" value={when} onChange={event => setWhen(event.target.value as keyof typeof WHEN)}>{(Object.keys(WHEN) as (keyof typeof WHEN)[]).map(key => <option key={key} value={key}>{WHEN[key]}</option>)}</select></label>
          {when !== "undated" && <div className={styles.pair}>{year(when === "window" ? "From World year" : "World year", from, setFrom)}{when === "window" && year("To World year", to, setTo)}</div>}
        </div>
        {displaySystem && time && time.kind !== "undated" && <p className={styles.quiet}>{formatTime(time, displaySystem)} in {displaySystem.name}</p>}
        <label className="st-field">Title on the timeline<input className="st-control" required maxLength={160} value={title ?? words.title} onChange={event => setTitle(event.target.value)} /></label>
        <label className="st-field">What people know about it<textarea className="st-control" required rows={3} value={account ?? words.account} onChange={event => setAccount(event.target.value)} /></label>
        {canHide && <label className={styles.tick}><input type="checkbox" checked={hide} onChange={event => setHide(event.target.checked)} /> Hide this entry from people who can only read the World</label>}
      </>}
      <p className={styles.quiet}>{what === "discovered" ? "It was already there before it was discovered, so a Campaign that starts earlier still includes it." : what === "other" ? "This shows on the timeline and doesn’t change what a Campaign starts with." : "A Campaign that starts when it isn’t there won’t suggest it."}</p>
      {error && <p role="alert" className={styles.problem}>{error}</p>}
      <div className={styles.row}><button type="button" className="st-button" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button><button type="submit" className="st-button is-primary" disabled={busy}>{busy ? "Saving…" : "Add to the timeline"}</button></div>
    </form>
  </dialog>;
}

/** Inside a History entry: which Races, Creatures and items it tells about. */
export function EntryRecords({ worldId, entryId, review }: { worldId: string; entryId: string; review: boolean }) {
  const [records, setRecords] = useState<{ id: number; kind: ContentKind; name: string; what: MomentKind }[]>([]);
  useEffect(() => {
    let live = true;
    // Someone who can't read this part of the World simply doesn't get the line.
    worldApi<{ records: typeof records }>(`/api/worlds/${worldId}/library?entry=${entryId}${review ? "&review=1" : ""}`).then(value => { if (live) setRecords(value.records); }, () => {});
    return () => { live = false; };
  }, [worldId, entryId, review]);
  if (!records.length) return null;
  return <p className={styles.about}><b>About</b> {records.map((record, index) => <span key={record.id}>{index > 0 && ", "}{record.name} <small>{CONTENT_KINDS[record.kind]} · {MOMENTS[record.what]}</small></span>)}</p>;
}
