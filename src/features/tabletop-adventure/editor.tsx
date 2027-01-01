"use client";
import { useState } from "react";
import { LibraryBig } from "lucide-react";
import Link from "next/link";
import type { Ask } from "./adventures";
import { Button, Check, Select, prepareHref } from "./fields";
import { newKey, type Draft, type playerPreview } from "./model";
import { Outline } from "./outline";
import type { Library, Review } from "./service";

type Saved = { id: string; revision: number; document: Draft };
type Below = { show: "players"; text: ReturnType<typeof playerPreview> } | { show: "review"; review: Review; request: string } | { show: "prepared"; session: number };

/** Everything that would be added to the Campaign, with the choices only that Campaign can answer. */
function Confirmation({ review, version, destination, busy, confirm, cancel }: { review: Review; version: number; destination: number; busy: boolean; confirm: (links: Record<string, number>, again: boolean) => void; cancel: () => void }) {
  const [links, setLinks] = useState<Record<string, number>>({}), [again, setAgain] = useState(false);
  const pick = ({ id, title }: { id: string; title: string }, shop: boolean) => <Select key={id} label={`${title}: ${shop ? "which shop" : "which NPC"} (optional)`} none="Decide during play" value={links[id]}
    options={(shop ? review.localShops : review.localPeople).map(local => ({ id: local.id, title: local.name }))}
    help={shop ? "Prepares that shop. It stays closed, and its stock doesn’t change." : "Only noted in your guide. No one joins the roster."}
    onChange={value => setLinks(now => { const next = { ...now }; if (value) next[id] = Number(value); else delete next[id]; return next; })}/>;
  return <section className="stt-entry" aria-label="Review">
    <h3>Use in {review.name}</h3>
    <p>This adds one planned Session from version {version}. Nothing starts, no one is added to it, and handouts stay private until you share them.</p>
    {review.scenes.map((scene, i) => <p key={i}><b>{scene.title}</b>{scene.opening && " (opening)"}: {scene.holds.join(", ") || "nothing else in it"}</p>)}
    {review.roles.map(role => pick(role, false))}{review.shops.map(shop => pick(shop, true))}
    {review.uses.map((use, i) => <small key={i}>{use}</small>)}
    {review.notes.map((note, i) => <p key={i}>{note}</p>)}
    {review.blockers.map((blocker, i) => <p key={i} role="alert">{blocker}</p>)}
    {review.previous.map(entry => <Link key={entry.session} href={prepareHref(destination, entry.session)}>Already prepared: {entry.title}, from version {entry.revision}</Link>)}
    {!!review.previous.length && <Check checked={again} onChange={setAgain}>Prepare another, separate playthrough</Check>}
    <div className="ad-row"><Button onClick={cancel}>Cancel</Button>
      <Button primary disabled={busy || !!review.blockers.length || !!review.previous.length && !again} onClick={() => confirm(links, again)}>Prepare this Session</Button></div>
  </section>;
}

export function AdventureEditor({ opened, library, campaign, busy, failed, ask, open, back }: {
  opened: Saved; library: Library; campaign: number; busy: boolean; failed: boolean; ask: Ask; open: (saved: Saved) => void; back: () => void;
}) {
  const [saved, setSaved] = useState(opened), [draft, setDraft] = useState(opened.document), [destination, setDestination] = useState(campaign), [below, setBelow] = useState<Below>();
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved.document), at = { id: saved.id, revision: saved.revision };
  const write = (change: (draft: Draft) => void) => { const next = structuredClone(draft); change(next); setDraft(next); setBelow(undefined); };
  const show = (latest: Saved) => { setSaved(latest); setDraft(latest.document); setBelow(undefined); };
  const save = async () => { const answer = await ask({ op: "save", existing: at, draft }, "open"); if (answer) show(answer.saved); };
  const saveSeparately = async () => { const answer = await ask({ op: "save", existing: at, separate: true, draft: { ...draft, title: `${draft.title.slice(0, 140)} (copy)` } }, "open"); if (answer) open(answer.saved); };
  const reopen = async () => {
    if (dirty && !confirm("Discard your edits and open the newest saved version?")) return;
    const latest = (await ask({ op: "library" }, "library"))?.adventures.find(entry => entry.id === saved.id);
    const answer = latest && await ask({ op: "open", id: latest.id, revision: latest.revision }, "open");
    if (answer) show(answer.saved);
  };
  const review = async () => { const answer = await ask({ op: "review", ...at }, "review", destination); if (answer) setBelow({ show: "review", review: answer.review, request: newKey() }); };
  return <div className="ad-flow" data-table-draft={dirty}>
    <div className="ad-row">
      <Button onClick={() => { if (!dirty || confirm("Leave without saving your edits?")) back(); }}><LibraryBig size={16}/> Library</Button>
      <h3>{draft.title || "Untitled"}</h3><small role="status">{dirty ? "Unsaved changes" : `Saved, version ${saved.revision}`}</small>
      <Button primary disabled={busy || !dirty || !draft.title.trim()} onClick={save}>Save</Button>
      <Button disabled={busy || dirty} onClick={async () => { const answer = await ask({ op: "preview", ...at }, "preview"); if (answer) setBelow({ show: "players", text: answer.preview }); }}>Preview as a player</Button>
    </div>
    {failed && <div className="ad-row"><Button disabled={busy} onClick={reopen}>Open the newest version</Button>{dirty && <Button disabled={busy} onClick={saveSeparately}>Save as a separate copy</Button>}</div>}
    <div className="ad-row">
      <Select label="Use it in" value={destination} options={library.campaigns.map(({ id, name }) => ({ id, title: name }))} onChange={value => { setDestination(Number(value)); setBelow(undefined); }}/>
      <Button disabled={busy || dirty} onClick={review}>Use in Campaign</Button>
      <small>{dirty ? "Save first." : "You see everything before it is added."}</small>
    </div>
    {below?.show === "players" && <section className="stt-entry" aria-label="Player preview"><h4>What players see</h4><p>{below.text.description || "You haven’t written a player introduction yet."}</p><p>{below.text.players}</p><Button onClick={() => setBelow(undefined)}>Close</Button></section>}
    {below?.show === "review" && <Confirmation key={below.request} review={below.review} version={saved.revision} destination={destination} busy={busy} cancel={() => setBelow(undefined)} confirm={async (links, again) => {
      const answer = await ask({ op: "apply", ...at, request: below.request, stamp: below.review.stamp, links, again, confirm: true }, "applied", destination);
      if (answer) setBelow({ show: "prepared", session: answer.session });
    }}/>}
    {below?.show === "prepared" && <section className="stt-entry" role="status"><p>The Session is prepared. Nothing has started.</p><Link className="st-button is-primary" href={prepareHref(destination, below.session)}>Open prepared Session</Link></section>}
    <Outline draft={draft} choices={library.choices} write={write}/>
  </div>;
}
