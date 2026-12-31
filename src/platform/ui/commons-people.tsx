"use client";

import Link from "next/link";
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { changePerson, loadPeople, loadPerson, markNotices, type PersonChange, reportPerson, saveChoices } from "@/app/commons/actions";
import type { ActionResult } from "@/platform/action";
import { type Notice, PEOPLE_TABS, type People, type PeopleTab, type Person, type PersonCard, PRESENCE_LABELS, type Pulse } from "@/platform/community/pulse";
import { MessageText, Tip, when } from "./commons-extras";
import { Portrait } from "./parts";
import styles from "./commons-center.module.css";

/** `person` is an ID, or an "@username" taken from a message. */
export type Side = { tab: PeopleTab; person: string | null };
const REFRESH_AFTER = 45_000;
const presenceWords = (person: Person) => person.presence ? PRESENCE_LABELS[person.presence] : "Offline";

/** Asks once more before anything that is hard to reverse. */
function Ask({ label, question, onYes, disabled }: { label: string; question: string; onYes: () => void; disabled: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" disabled={disabled} onClick={() => setAsking(true)}>{label}</button>;
  return <span className={styles.ask}><span>{question}</span><button type="button" disabled={disabled} onClick={onYes}>Yes, {label.toLowerCase()}</button><button type="button" disabled={disabled} onClick={() => setAsking(false)}>Cancel</button></span>;
}
function Row({ person, onOpen }: { person: Person; onOpen: (id: string) => void }) {
  return <button type="button" className={styles.person} onClick={() => onOpen(person.id)}>
    <span className={styles.presence} data-presence={person.presence ?? "offline"} aria-hidden="true" />
    <span>{person.name}<small>{person.called && `${person.called} · `}{presenceWords(person)}</small></span>
  </button>;
}

export function PeoplePanel({ initial, initialFind, side, pulse, onSide, onMessage, onVisit, onBlocked, onRead }: {
  initial: People; initialFind: string; side: Side; pulse: Pulse; onSide: (side: Side) => void; onMessage: (person: { userId: string; displayName: string }) => Promise<string | null>; onVisit: (notice: Notice) => void; onBlocked: () => void; onRead: () => void;
}) {
  const [people, setPeople] = useState(initial), [find, setFind] = useState(initialFind);
  const [shown, setShown] = useState<{ who: string; card: PersonCard | null; problem: string | null } | null>(null);
  const [busy, setBusy] = useState(false), [said, setSaid] = useState<ActionResult | null>(null);
  const lastLoad = useRef<{ at: number; counts: string }>({ at: 0, counts: "" }), findRef = useRef(initialFind), turn = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++turn.current, next = await loadPeople(findRef.current).catch(() => null);
    if (next && mine === turn.current) setPeople(next);
  }, []);
  // Each count that changes may mean a new request or notice. Who is online is checked now and then.
  useEffect(() => {
    const counts = `${pulse.notices}/${pulse.requests}`, last = lastLoad.current, now = Date.now();
    if (!last.at) { lastLoad.current = { at: now, counts }; return; }
    if (counts === last.counts && (now - last.at < REFRESH_AFTER || document.visibilityState !== "visible")) return;
    lastLoad.current = { at: now, counts };
    void refresh();
  }, [pulse, refresh]);

  const who = side.person;
  const open = useCallback(async (person: string) => {
    const result = await loadPerson(person).catch(() => ({ problem: "This profile didn’t load. Check your connection and try again." }));
    setShown("card" in result ? { who: person, card: result.card, problem: null } : { who: person, card: null, problem: result.problem });
  }, []);
  useEffect(() => { if (who) { const timer = window.setTimeout(() => void open(who), 0); return () => window.clearTimeout(timer); } }, [who, open]);

  const go = (tab: PeopleTab) => { setSaid(null); onSide({ tab, person: null }); };
  const show = (id: string) => { setSaid(null); setShown(null); onSide({ ...side, person: id }); };
  async function work(task: () => Promise<ActionResult>) {
    if (busy) return false;
    setBusy(true); setSaid(null);
    const result = await task().catch(() => ({ ok: false, message: "That didn’t reach the server. Check your connection and try again." }));
    if (result.message) setSaid(result);
    await refresh(); onRead(); setBusy(false);
    return result.ok;
  }
  const change = async (kind: PersonChange, person: { id: string }) => {
    const done = await work(() => changePerson(kind, person.id));
    if (done && side.person) await open(side.person);
    if (done && (kind === "block" || kind === "unblock")) onBlocked();
  };
  const search = (event: FormEvent) => { event.preventDefault(); findRef.current = find; void work(async () => ({ ok: true, message: "" })); };
  const received = people.known.filter(person => person.relation === "received");

  let content: ReactNode;
  if (who) {
    const current = shown?.who === who ? shown : null, card = current?.card;
    content = <div className={styles.card}>
      <button type="button" className={styles.back} onClick={() => go(side.tab)}>← Back to {side.tab}</button>
      {!current ? <p className={styles.quiet} role="status">Loading…</p> : !card ? <p className={styles.quiet}>{current.problem}</p> : <Profile key={card.id} card={card} busy={busy} change={kind => void change(kind, card)}
        message={async () => { setBusy(true); const refused = await onMessage({ userId: card.id, displayName: card.name }); setBusy(false); setSaid(refused ? { ok: false, message: refused } : null); }}
        report={reason => work(() => reportPerson(card.id, reason))} />}
    </div>;
  } else if (side.tab === "Members") content = <>
    <div className={styles.head}><h2>Members</h2><Tip label="About members">Choose someone to see their profile, write to them or add them as a friend. People who don’t want to be found by name aren’t listed.</Tip></div>
    <form role="search" className={styles.find} onSubmit={search}><input type="search" aria-label="Find a member" placeholder="Name or username" maxLength={100} value={find} onChange={event => setFind(event.target.value)} /><button type="submit" disabled={busy}>Find</button></form>
    {people.members.map(person => <Row key={person.id} person={person} onOpen={show} />)}
    {!people.members.length && <p className={styles.quiet}>{findRefText(find)}</p>}
    {people.more && <p className={styles.quiet}>Only the first 40 are shown. Search to narrow it down.</p>}
  </>;
  else if (side.tab === "Friends") content = <>
    <div className={styles.head}><h2>Friends</h2><Tip label="About friends">Friends see when you’re online and can always find you, unless you choose otherwise. Being friends doesn’t open anyone’s Campaigns.</Tip></div>
    {([["received", "Asked you"], ["friend", "Your friends"], ["sent", "Waiting for an answer"]] as const).map(([relation, title]) => {
      const rows = people.known.filter(person => person.relation === relation);
      if (!rows.length && relation !== "friend") return null;
      return <section key={relation} className={styles.group}><h3>{title}</h3>{rows.length ? rows.map(person => <div key={person.id} className={styles.request}><Row person={person} onOpen={show} />
        {relation === "received" && <span><button type="button" disabled={busy} onClick={() => void change("accept", person)}>Accept</button><button type="button" disabled={busy} onClick={() => void change("decline", person)}>Decline</button></span>}</div>) : <p className={styles.quiet}>No friends added yet. Look under Members for someone you play with.</p>}</section>;
    })}
  </>;
  else if (side.tab === "Notices") content = <>
    <div className={styles.head}><h2>Notices</h2><Tip label="About notices">Mentions, replies, friend requests and word from the moderators. Notices you’ve read are kept for 90 days.</Tip>
      {people.notices.some(notice => notice.unread) && <button type="button" className={styles.back} disabled={busy} onClick={() => void work(() => markNotices())}>Mark all as read</button>}</div>
    {!people.notices.length && <p className={styles.quiet}>Nothing yet. You’ll see it here when someone mentions you, replies to you or wants to be friends.</p>}
    <ul className={styles.notices} aria-label="Notices">{people.notices.map(notice => { const body = <>
      <span>{notice.unread && <span className={styles.fresh}>New</span>}{noticeWords(notice)}</span>
      {(notice.kind === "mention" || notice.kind === "reply") && notice.content && <q><MessageText>{notice.content.length > 140 ? notice.content.slice(0, 140) + "…" : notice.content}</MessageText></q>}
      <time dateTime={notice.createdAt}>{when(notice.createdAt)}</time></>, leads = notice.kind.startsWith("friend") || Boolean(notice.room && notice.messageId);
      return <li key={notice.id} data-unread={notice.unread}>{leads ? <button type="button" onClick={() => { if (notice.unread) void work(() => markNotices(notice.id)); if (notice.kind.startsWith("friend")) go("Friends"); else onVisit(notice); }}>{body}</button> : <div>{body}</div>}</li>; })}</ul>
  </>;
  else content = <>
    <div className={styles.head}><h2>Privacy</h2><Tip label="About privacy">Campaign chats are separate. Everyone at your table can always talk there.</Tip></div>
    <form key={JSON.stringify(people.choices)} className={styles.choices} onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); void work(() => saveChoices(form)); }}>
      <label>Show me as<select name="status" defaultValue={people.choices.status}><option value="online">Online</option><option value="away">Away</option><option value="busy">Do not disturb</option><option value="invisible">Invisible</option></select><small>Do not disturb also turns off your new-message counts.</small></label>
      <label>Who can see when you’re online<Audience name="presence" value={people.choices.presence} /></label>
      <label>Who can start a conversation with you<Audience name="messages" value={people.choices.directMessages} /><small>Conversations you already have stay open.</small></label>
      <label className={styles.check}><input type="checkbox" name="requests" defaultChecked={people.choices.friendRequests} />Let people send friend requests</label>
      <label className={styles.check}><input type="checkbox" name="searchable" defaultChecked={people.choices.searchable} />List me under Members</label>
      <label className={styles.check}><input type="checkbox" name="mentions" defaultChecked={people.choices.mentions} />Tell me about mentions and replies</label>
      <button type="submit" className={styles.primary} disabled={busy}>Save choices</button>
    </form>
    <p className={styles.quiet}><span>Your Display Name, bio and portrait are under <Link href="/profile/settings">Account Settings</Link>.</span></p>
    <section className={styles.group}><h3>Blocked members</h3>{people.blocked.length ? people.blocked.map(person => <div key={person.id} className={styles.request}><span>{person.name}</span><span><button type="button" disabled={busy} onClick={() => void change("unblock", person)}>Unblock</button></span></div>) : <p className={styles.quiet}>Nobody is blocked.</p>}</section>
  </>;

  return <>
    <div className={styles.tabs} role="group" aria-label="People">{PEOPLE_TABS.map(tab => { const count = tab === "Friends" ? received.length : tab === "Notices" ? pulse.notices : 0;
      return <button key={tab} type="button" aria-pressed={side.tab === tab} onClick={() => go(tab)}>{tab}{count > 0 && <> · {count}</>}</button>; })}</div>
    {said && <p className={styles.said} data-ok={said.ok} role={said.ok ? "status" : "alert"}>{said.message}</p>}
    {content}
  </>;
}
const findRefText = (find: string) => find ? "Nobody matches, or they chose not to be listed." : "Nobody else is here yet.";
const Audience = ({ name, value }: { name: string; value: string }) => <select name={name} defaultValue={value}><option value="everyone">Everyone</option><option value="friends">Friends only</option><option value="nobody">Nobody</option></select>;

function noticeWords({ kind, actor, room, detail }: Notice) {
  const place = room ? ` in ${room.name}` : "", reason = detail ? ` Reason: ${detail}` : "";
  if (kind === "mention") return `${actor} mentioned you${place}.`;
  if (kind === "reply") return `${actor} replied to you${place}.`;
  if (kind === "friend-request") return `${actor} wants to be friends.`;
  if (kind === "friend-accepted") return `You and ${actor} are now friends.`;
  return kind === "message-removed" ? `A moderator removed one of your messages${place}.${reason}` : `Your posting in The Commons was paused.${reason}`;
}

function Profile({ card, busy, change, message, report }: { card: PersonCard; busy: boolean; change: (kind: PersonChange) => void; message: () => void; report: (reason: string) => Promise<boolean> }) {
  const [reporting, setReporting] = useState(false);
  return <>
    <div className={styles.cardHead}><Portrait id={card.id} name={card.name} version={card.portrait} large /><div><h2>{card.name}</h2><p>{card.called ?? (card.username && `@${card.username}`)}<br /><span className={styles.presence} data-presence={card.presence ?? "offline"} aria-hidden="true" /> {presenceWords(card)}</p></div></div>
    {card.badge && <span className={styles.badge}>{card.badge}</span>}
    <p className={styles.bio}>{card.bio || "No bio yet."}</p>
    {card.relation === "self" ? <Link className={styles.link} href="/profile/settings">Edit my profile</Link> : <div className={styles.acts}>
      {card.canMessage ? <button type="button" className={styles.primary} disabled={busy} onClick={message}>Message</button> : !card.blocked && <small>Not taking new messages from you.</small>}
      {card.canAsk && <button type="button" disabled={busy} onClick={() => change("ask")}>Add friend</button>}
      {card.relation === "received" && <><button type="button" disabled={busy} onClick={() => change("accept")}>Accept friend request</button><button type="button" disabled={busy} onClick={() => change("decline")}>Decline</button></>}
      {card.relation === "sent" && <button type="button" disabled={busy} onClick={() => change("remove")}>Withdraw friend request</button>}
      {card.relation === "friend" && <Ask label="Remove friend" question="Remove this friend?" disabled={busy} onYes={() => change("remove")} />}
      {card.blocked ? <button type="button" disabled={busy} onClick={() => change("unblock")}>Unblock</button> : <Ask label="Block" question="You won’t see their messages, and neither of you can write to the other. They aren’t told." disabled={busy} onYes={() => change("block")} />}
      {!reporting ? <button type="button" disabled={busy} onClick={() => setReporting(true)}>Report member</button>
        : <form className={styles.choices} onSubmit={async event => { event.preventDefault(); if (await report(String(new FormData(event.currentTarget).get("reason")))) setReporting(false); }}>
          <label>What’s wrong<textarea name="reason" required minLength={3} maxLength={500} rows={3} disabled={busy} autoFocus /><small>Staff will see your name and what you write. To report one message, use the ••• beside it.</small></label>
          <span className={styles.ask}><button type="submit" disabled={busy}>Send report</button><button type="button" disabled={busy} onClick={() => setReporting(false)}>Cancel</button></span></form>}
    </div>}
  </>;
}
