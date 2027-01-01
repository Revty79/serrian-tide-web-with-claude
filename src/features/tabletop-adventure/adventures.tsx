"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, LibraryBig } from "lucide-react";
import Link from "next/link";
import { CardPanel } from "@/components/cards";
import { adventureAction } from "./actions";
import { AdventureEditor } from "./editor";
import { Button, Check, FactValue, Field, Select, matches, prepareHref } from "./fields";
import { newDraft } from "./model";
import type { Action, Answer, Library } from "./service";
import "@/features/tabletop-session/session.css";
import "./adventure.css";

type Of<Kind extends Answer["kind"]> = Extract<Answer, { kind: Kind }>;
/** Asks the server and shows what it refuses. Without an answer nothing changed. */
export type Ask = <Kind extends Answer["kind"]>(action: Action, kind: Kind, campaign?: number) => Promise<Of<Kind> | undefined>;
type Place = { at: "library" } | { at: "prep"; prep: Of<"prep">; session?: number } | { at: "draft"; saved: Of<"open">["saved"] } | { at: "guide"; guide: Of<"guide">["guide"] };

/** Only what was written before play can be copied, and every entry can be read first. */
function Prep({ prep, busy, create, back }: { prep: Of<"prep">; busy: boolean; create: (title: string, chosen: string[]) => void; back: () => void }) {
  const [search, setSearch] = useState(""), [title, setTitle] = useState(""), [chosen, choose] = useState<string[]>([]);
  const { entries } = prep, titleOf = (key: string) => entries.find(entry => entry.key === key)?.title;
  return <div className="ad-flow">
    <h3>Create from Prep</h3>
    <p>Choose what to copy. Choose the Scene an entry belongs to as well, and its Encounter. Anything without a Scene goes in the first Scene you choose.</p>
    <p>NPCs bring only their name. Checks and shops become private reminders. Players, rolls, purchases, notes about a Character and notes from Scenes you already played are never copied.</p>
    <Field label="Adventure title" value={title} onChange={setTitle}/>
    <Field label="Search your Prep" value={search} onChange={setSearch}/>
    <div className="ad-list">
      {entries.filter(entry => matches(`${entry.kind} ${entry.title}`, search)).map(entry => {
        const { card, key, kind } = entry, from = [kind !== "Scene" && entry.scene && titleOf("scene" + entry.scene), kind !== "Encounter" && entry.encounter && titleOf("encounter" + entry.encounter)].filter(Boolean).join(", ");
        return <div className="stt-entry" key={key}>
          <Check checked={chosen.includes(key)} onChange={on => choose(on ? [...chosen, key] : chosen.filter(other => other !== key))}>{card ? card.kind.slice(0, 1).toUpperCase() + card.kind.slice(1) : kind}: {entry.title}</Check>
          {from && <small>In {from}</small>}
          <details><summary>What is copied</summary>
            {[entry.body, entry.location, entry.type && `Type: ${entry.type}`, entry.notes, card?.instructions].filter(Boolean).map((text, i) => <p key={i}>{text}</p>)}
            {card && <small>{[card.image && "Its picture", entry.reference && `${card.quantity} × ${entry.reference}`, ...([["credits", "Credits"], ["experience", "Experience"], ["fame", "Fame"], ["quintessence", "Quintessence"]] as const).map(([amount, name]) => card[amount] > 0 && `${card[amount]} ${name}`)].filter(Boolean).join(", ")}</small>}
          </details>
        </div>;
      })}
      {!entries.length && <p>There is nothing to copy here yet. Prepare a Scene first, or start a new adventure.</p>}
    </div>
    <div className="ad-row"><Button onClick={back}>Cancel</Button><Button primary disabled={busy || !title.trim() || !chosen.length} onClick={() => create(title, chosen)}>Copy selected ({chosen.length})</Button></div>
  </div>;
}

/** One prepared Session: its own facts, and the plan it came from. */
function Playthrough({ guide, campaign, busy, ask, back }: { guide: Of<"guide">["guide"]; campaign: number; busy: boolean; ask: Ask; back: () => void }) {
  const [saved, setSaved] = useState({ facts: guide.facts, version: guide.version }), [facts, setFacts] = useState(guide.facts), { plan } = guide;
  const dirty = JSON.stringify(facts) !== JSON.stringify(saved.facts), chosen = (id: string) => guide.matches[id] && <> (played by {guide.matches[id]})</>;
  const save = async () => { const done = await ask({ op: "facts", session: guide.session, version: saved.version, facts }, "facts"); if (done) setSaved({ facts, version: done.version }); };
  return <div className="ad-flow" data-table-draft={dirty}>
    <div className="ad-row"><Button onClick={() => { if (!dirty || confirm("Leave without saving these facts?")) back(); }}><LibraryBig size={16}/> Library</Button>
      <Link className="st-button is-primary" href={prepareHref(campaign, guide.session)}>Open prepared Session</Link></div>
    <h3>{guide.title}</h3><small>Prepared from version {guide.revision}. Change the Scenes themselves in the Session.</small>
    <h4>G.O.D. only: facts in this Campaign</h4>
    {facts.map((fact, i) => <FactValue key={fact.id} fact={fact} onChange={value => setFacts(facts.map((other, j) => i === j ? { ...other, value } : other))}/>)}
    {facts.length ? <Button primary disabled={busy || !dirty} onClick={save}>Save facts</Button> : <p>This adventure has no facts.</p>}
    {plan.scenes.map(scene => <details key={scene.id}>
      <summary>{scene.title}{scene.id === plan.start && " (opening)"}</summary>
      {scene.notes && <p>{scene.notes}</p>}
      {scene.map && <p>Map: {scene.map.label}, version {scene.map.revision}. Choose it when you start the Scene.</p>}
      {plan.cast.filter(role => scene.people.includes(role.id)).map(role => <p key={role.id}><b>{role.name}</b>{chosen(role.id)} {role.role}</p>)}
      {scene.cards.filter(card => card.kind === "check" || card.kind === "shop").map(card => <p key={card.id}><b>{card.title}</b>{guide.matches[card.id] && <> ({guide.matches[card.id]})</>} {[card.body, card.instructions].filter(Boolean).join(" ")}</p>)}
      <p>Where it may go next: {plan.scenes.filter(other => scene.routes.includes(other.id)).map(other => other.title).join(", ") || "anywhere"}</p>
      <Link className="st-button is-secondary" href={prepareHref(campaign, guide.session, `&scene=${guide.scenes[scene.id]}&workspace=scenes`)}>Open Scene</Link>
    </details>)}
  </div>;
}

function Shelf({ library, session, busy, ask, go, reload }: { library: Library; session?: number; busy: boolean; ask: Ask; go: (place: Place) => void; reload: () => void }) {
  const [title, setTitle] = useState(""), [from, setFrom] = useState(session), [search, setSearch] = useState(""), [archived, setArchived] = useState(false);
  const list = library.adventures.filter(entry => entry.archived === archived && matches(entry.title, search));
  const open = async (action: Action) => { const answer = await ask(action, "open"); if (answer) go({ at: "draft", saved: answer.saved }); };
  const change = async (action: Action) => { if (await ask(action, "done")) reload(); };
  return <>
    <div className="ad-pair">
      <section className="stt-entry"><h3>New adventure</h3><p>All it needs is a title. Maps and Scenes can come later.</p>
        <Field label="Adventure title" value={title} onChange={setTitle}/>
        <Button primary disabled={busy || !title.trim()} onClick={() => open({ op: "save", draft: newDraft(title.trim()) })}>New adventure</Button></section>
      <section className="stt-entry"><h3>Create from Prep</h3><p>Copy what you already prepared in this Campaign.</p>
        <Select label="From" none="Campaign materials only" value={from} options={library.sessions} onChange={value => setFrom(Number(value) || undefined)}/>
        <Button disabled={busy} onClick={async () => { const prep = await ask({ op: "prep", session: from }, "prep"); if (prep) go({ at: "prep", prep, session: from }); }}>Create from Prep</Button></section>
    </div>
    {!!library.prepared.length && <><h3>In this Campaign</h3>{library.prepared.map(entry => <div className="ad-row stt-entry" key={entry.session}><b>{entry.title}</b><small>From version {entry.revision}</small>
      <Button disabled={busy} onClick={async () => { const answer = await ask({ op: "guide", session: entry.session }, "guide"); if (answer) go({ at: "guide", guide: answer.guide }); }}>Facts and routes</Button></div>)}</>}
    <div className="ad-row"><h3>My adventures</h3>
      <input aria-label="Search adventures" type="search" className="st-control" placeholder="Search by title" value={search} onChange={event => setSearch(event.target.value)}/>
      <Check checked={archived} onChange={setArchived}>Archived</Check></div>
    {!list.length && <p>{search ? "No adventure has that title." : archived ? "Nothing is archived." : "You haven’t written an adventure yet."}</p>}
    {list.map(({ id, revision, title: name, scenes, used }) => <div className="ad-row stt-entry" key={id}>
      <BookOpen size={18}/><b>{name}</b><small>{scenes} {scenes === 1 ? "Scene" : "Scenes"}, version {revision}</small>
      {archived ? <>
        <Button disabled={busy} onClick={() => change({ op: "archive", id, revision, archived: false })}>Restore</Button>
        {!used && <Button disabled={busy} onClick={() => { if (confirm(`Delete ${name} for good? This can’t be undone.`)) void change({ op: "delete", id, revision, confirm: true }); }}>Delete</Button>}
      </> : <>
        <Button primary disabled={busy} onClick={() => open({ op: "open", id, revision })}>Open</Button>
        <Button disabled={busy} onClick={() => open({ op: "duplicate", id, revision, title: `${name.slice(0, 140)} (copy)` })}>Duplicate</Button>
        <Button disabled={busy} onClick={() => { if (confirm(`Archive ${name}? Sessions you prepared from it stay as they are.`)) void change({ op: "archive", id, revision, archived: true }); }}>Archive</Button>
      </>}
    </div>)}
  </>;
}

/** A G.O.D.'s private adventures, opened from one of their Campaigns. */
export function Adventures({ campaign, session, active }: { campaign: number; session?: number; active: boolean }) {
  const [library, setLibrary] = useState<Library>(), [place, setPlace] = useState<Place>({ at: "library" });
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), running = useRef(false);
  const ask: Ask = useCallback(async (action, kind, target = campaign) => {
    if (running.current) return;
    running.current = true; setBusy(true); setError("");
    try {
      const answer = await adventureAction({ campaign: target, action });
      if (answer.kind === "error") setError(answer.message);
      else if (answer.kind === kind) return answer as Of<typeof kind>;
    } catch { setError("The server didn’t answer. Your edits are still here. Try again."); }
    finally { running.current = false; setBusy(false); }
  }, [campaign]);
  const load = useCallback(async () => { const answer = await ask({ op: "library" }, "library"); if (answer) setLibrary(answer); }, [ask]);
  const wanted = active && !library;
  useEffect(() => { if (wanted) queueMicrotask(load); }, [wanted, load]);
  const go = (next: Place) => { setError(""); setPlace(next); };
  const back = () => { go({ at: "library" }); void load(); };

  return <CardPanel className="ct-card ad-workspace">
    <div className="ad-row"><span className="ct-kicker">Private, G.O.D. only</span><span role="status">{busy && "Working…"}</span></div>
    {error && <p role="alert">{error}</p>}
    {!library ? error ? <Button disabled={busy} onClick={load}>Try again</Button> : <p>Opening your adventures…</p>
      : place.at === "prep" ? <Prep prep={place.prep} busy={busy} back={back} create={async (title, chosen) => {
          const answer = await ask({ op: "import", session: place.session, stamp: place.prep.stamp, title, chosen }, "open"); if (answer) go({ at: "draft", saved: answer.saved });
        }}/>
      : place.at === "guide" ? <Playthrough guide={place.guide} campaign={campaign} busy={busy} ask={ask} back={back}/>
      : place.at === "draft" ? <AdventureEditor key={place.saved.id} opened={place.saved} library={library} campaign={campaign} busy={busy} failed={!!error} ask={ask} open={saved => go({ at: "draft", saved })} back={back}/>
      : <Shelf library={library} session={session} busy={busy} ask={ask} go={go} reload={load}/>}
  </CardPanel>;
}
