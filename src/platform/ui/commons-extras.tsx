"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { changeConversationAction, pulseAction, readNoticesAction, searchMessagesAction } from "@/app/commons/reading-actions";
import type { ChatHome } from "@/features/chat/chat-home";
import { type FoundMessage, PRESENCE_LABELS, type Presence, type Pulse, type RoomState, splitMentions, UNREAD_LIMIT } from "@/platform/community/pulse";
import styles from "./commons-extras.module.css";

const OPEN_EVERY = 15_000, BACKGROUND_EVERY = 60_000;

/**
 * Keeps the counts beside each conversation current and records what has been read. The open conversation has its
 * own live connection. This covers all the others with one small request.
 */
export function usePulse(home: ChatHome, initial: Pulse, open: { roomSlug: string | null; newestId: number; atNewest: boolean }) {
  const [pulse, setPulse] = useState(initial);
  const openRef = useRef(open), homeRef = useRef(home), latest = useRef(0);
  useEffect(() => { openRef.current = open; homeRef.current = home; });

  const refresh = useCallback(async () => {
    const turn = ++latest.current, { roomSlug, newestId, atNewest } = openRef.current;
    const reading = roomSlug && newestId && atNewest && document.visibilityState === "visible";
    const result = await pulseAction(homeRef.current, reading ? { roomSlug, messageId: newestId } : null).catch(() => null);
    // Only the last answer counts. The chat itself reports a lost connection or sign-in.
    if (result?.ok && turn === latest.current) setPulse(result.data);
  }, []);
  const change = useCallback(async (roomSlug: string, input: { muted?: boolean; hidden?: boolean }) => {
    const turn = ++latest.current, result = await changeConversationAction(homeRef.current, { roomSlug, ...input }).catch(() => null);
    if (result?.ok && turn === latest.current) setPulse(result.data);
    return result?.ok ? null : result?.error.message ?? "That couldn’t be saved. Check your connection and try again.";
  }, []);

  useEffect(() => { void refresh(); }, [refresh, open.roomSlug, open.newestId, open.atNewest]);
  useEffect(() => {
    let timer = 0;
    const wait = () => { timer = window.setTimeout(async () => { await refresh(); wait(); }, document.visibilityState === "visible" ? OPEN_EVERY : BACKGROUND_EVERY); };
    const returned = () => { if (document.visibilityState === "visible") { window.clearTimeout(timer); void refresh(); wait(); } };
    wait();
    document.addEventListener("visibilitychange", returned);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", returned); };
  }, [refresh]);
  return { pulse, change };
}

const amount = (unread: number) => unread > UNREAD_LIMIT ? `${UNREAD_LIMIT}+` : String(unread);
/** For the list on small screens, where only text can be shown. */
export const roomNote = (state?: RoomState) => state?.unread ? ` (${amount(state.unread)} new)` : state?.muted ? " (muted)" : "";
export const presenceLabel = (state?: RoomState) => state?.presence ? PRESENCE_LABELS[state.presence] : null;
export function RoomMarks({ state }: { state?: RoomState }) {
  if (!state?.unread) return state?.muted ? <span className={styles.muted}>Muted</span> : null;
  return <span className={styles.unread}>{amount(state.unread)}<span className={styles.spoken}> new {state.unread === 1 ? "message" : "messages"}</span></span>;
}
export function PresenceDot({ presence }: { presence: Presence | null | undefined }) {
  return presence ? <span className={styles.dot} data-presence={presence} title={PRESENCE_LABELS[presence]}><span className={styles.spoken}>{PRESENCE_LABELS[presence]}</span></span> : null;
}
export function MessageText({ children }: { children: string | null }) {
  return splitMentions(children ?? "").map((part, index) => part.mention ? <span key={index} className={styles.mention}>{part.text}</span> : part.text);
}
export function JumpToLatest({ show, onJump }: { show: boolean; onJump: () => void }) {
  return show ? <div className={styles.jump}><button type="button" onClick={onJump}>Jump to latest</button></div> : null;
}

/** Search, mute and hide for the open conversation. The parent gives it the room as its key, so a search never carries over. */
export function ConversationTools({ home, roomSlug, state, direct, change, onHidden, onShow }: {
  home: ChatHome; roomSlug: string; state?: RoomState; direct: boolean; change: ReturnType<typeof usePulse>["change"]; onHidden: () => void; onShow: (messageId: number) => Promise<string | null>;
}) {
  const [searching, setSearching] = useState(false), [words, setWords] = useState("");
  const [found, setFound] = useState<FoundMessage[] | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  const work = async (task: () => Promise<string | null>) => { if (busy) return; setBusy(true); setProblem(null); try { setProblem(await task()); } finally { setBusy(false); } };
  const search = (event: FormEvent) => {
    event.preventDefault();
    void work(async () => {
      const result = await searchMessagesAction(home, { roomSlug, search: words }).catch(() => null);
      setFound(result?.ok ? result.data : null);
      return result?.ok ? null : result?.error.message ?? "The search didn’t reach the server. Try again.";
    });
  };
  return <div className={styles.tools}>
    <div className={styles.toolRow}>
      <button type="button" aria-expanded={searching} onClick={() => { setSearching(!searching); setFound(null); setProblem(null); }}>{searching ? "Close search" : "Search"}</button>
      <button type="button" disabled={busy || !state} onClick={() => void work(() => change(roomSlug, { muted: !state?.muted }))}>{state?.muted ? "Unmute" : "Mute"}</button>
      {direct && <button type="button" disabled={busy || !state} onClick={() => void work(async () => { const refused = await change(roomSlug, { hidden: true }); if (!refused) onHidden(); return refused; })}>Hide until a new message</button>}
      {state?.muted && <small>New messages here aren’t counted.</small>}
    </div>
    {searching && <form role="search" onSubmit={search} className={styles.search}><input type="search" aria-label="Search this conversation" value={words} onChange={event => setWords(event.target.value)} minLength={2} maxLength={100} placeholder="Words in this conversation" autoFocus /><button type="submit" disabled={busy || words.trim().length < 2}>{busy ? "Searching…" : "Find"}</button></form>}
    {problem && <p role="alert">{problem}</p>}
    {searching && found && (found.length ? <ul className={styles.found} aria-label="Messages found">{found.map(message => <li key={message.id}><button type="button" disabled={busy} onClick={() => void work(() => onShow(message.id))}><strong>{message.author}</strong> <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time><span>{message.content}</span></button></li>)}</ul>
      : <p role="status">Nothing in this conversation matches.</p>)}
    {searching && found?.length === 50 && <p>Only the newest 50 are shown. Add another word to narrow it down.</p>}
  </div>;
}

/** Marks notices read once their page is really open. A link that is only prepared in advance doesn't count. */
export function NoticesSeen() {
  useEffect(() => { void readNoticesAction().catch(() => undefined); }, []);
  return null;
}
