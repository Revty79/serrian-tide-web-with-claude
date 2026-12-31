"use client";

import { type FormEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { changeConversationAction, pulseAction, searchMessagesAction } from "@/app/commons/reading-actions";
import type { ChatHome } from "@/features/chat/chat-home";
import { type FoundMessage, PRESENCE_LABELS, type Presence, type Pulse, type RoomState, splitMentions, TITLE_LIMIT, UNREAD_LIMIT } from "@/platform/community/pulse";
import styles from "./commons-extras.module.css";

const OPEN_EVERY = 15_000, BACKGROUND_EVERY = 60_000;

/**
 * Keeps the counts beside each conversation current and records what has been read. The open conversation has its
 * own live connection. This covers all the others with one small request.
 */
export function usePulse(home: ChatHome, initial: Pulse, open: { roomSlug: string | null; post: number | null; newestId: number; atNewest: boolean }) {
  const [pulse, setPulse] = useState(initial);
  const openRef = useRef(open), homeRef = useRef(home), latest = useRef(0);
  useEffect(() => { openRef.current = open; homeRef.current = home; });

  const refresh = useCallback(async () => {
    const turn = ++latest.current, { roomSlug, post, newestId, atNewest } = openRef.current;
    const reading = roomSlug && newestId && atNewest && document.visibilityState === "visible";
    const result = await pulseAction(homeRef.current, reading ? { roomSlug, messageId: newestId, post } : null).catch(() => null);
    // Only the last answer counts. The chat itself reports a lost connection or sign-in.
    if (result?.ok && turn === latest.current) setPulse(result.data);
  }, []);
  const change = useCallback(async (roomSlug: string, input: { muted?: boolean; hidden?: boolean }) => {
    const turn = ++latest.current, result = await changeConversationAction(homeRef.current, { roomSlug, ...input }).catch(() => null);
    if (result?.ok && turn === latest.current) setPulse(result.data);
    return result?.ok ? null : result?.error.message ?? "That couldn’t be saved. Check your connection and try again.";
  }, []);

  useEffect(() => { void refresh(); }, [refresh, open.roomSlug, open.post, open.newestId, open.atNewest]);
  useEffect(() => {
    let timer = 0;
    const wait = () => { timer = window.setTimeout(async () => { await refresh(); wait(); }, document.visibilityState === "visible" ? OPEN_EVERY : BACKGROUND_EVERY); };
    const returned = () => { if (document.visibilityState === "visible") { window.clearTimeout(timer); void refresh(); wait(); } };
    wait();
    document.addEventListener("visibilitychange", returned);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", returned); };
  }, [refresh]);
  return { pulse, change, refresh };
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

const never = () => () => undefined;
/** Until the page is running, dates are written the same way everywhere. */
const useHydrated = () => useSyncExternalStore(never, () => true, () => false);
const localDay = (iso: string) => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
/** A line with the date, above the first message of each day. */
export function DayRule({ at, after }: { at: string; after?: string }) {
  const dayOf = useHydrated() ? localDay : (iso: string) => iso.slice(0, 10);
  return after && dayOf(after) === dayOf(at) ? null : <div className={styles.day}><span>{dayOf(at)}</span></div>;
}
/** Short enough for a list: the time today, the date before that. For lists that load after the page. */
export function when(iso: string) {
  const at = new Date(iso);
  return at.toDateString() === new Date().toDateString() ? at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : at.toLocaleDateString([], { month: "short", day: "numeric", ...(at.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
}

/** A question mark that explains the thing beside it, for a mouse, a finger or the keyboard. */
export function Tip({ label, children }: { label: string; children: string }) {
  const id = useId(), bubble = useRef<HTMLSpanElement>(null), button = useRef<HTMLButtonElement>(null);
  const hide = () => { if (bubble.current?.matches(":popover-open")) bubble.current.hidePopover(); };
  const show = () => {
    const text = bubble.current, at = button.current?.getBoundingClientRect();
    if (!text || !at) return;
    if (!text.matches(":popover-open")) text.showPopover();
    text.style.left = Math.max(8, Math.min(at.left + at.width / 2 - text.offsetWidth / 2, window.innerWidth - text.offsetWidth - 8)) + "px";
    text.style.top = (at.bottom + text.offsetHeight + 16 > window.innerHeight ? at.top - text.offsetHeight - 8 : at.bottom + 8) + "px";
  };
  return <span className={styles.tip} onPointerEnter={event => { if (event.pointerType === "mouse") show(); }} onPointerLeave={hide}>
    <button ref={button} type="button" aria-label={label} aria-describedby={id} onFocus={show} onBlur={hide} onClick={show} onKeyDown={event => { if (event.key === "Escape") hide(); }}>?</button>
    <span ref={bubble} id={id} role="tooltip" popover="manual" className={styles.bubble}>{children}</span>
  </span>;
}

const EMOJI = ["🙂", "😂", "😮", "😢", "👍", "👋", "🎉", "❤️", "🔥", "✨", "🎲", "⚔️", "🛡️", "🗺️", "🐉", "🌊"];
export function EmojiPicker({ onPick, disabled }: { onPick: (emoji: string) => void; disabled?: boolean }) {
  const list = useRef<HTMLDetailsElement>(null);
  return <details ref={list} className={styles.emoji} onToggle={closeOutside} onKeyDown={event => { if (event.key === "Escape") event.currentTarget.open = false; }}>
    <summary aria-label="Add an emoji">🙂</summary>
    <div>{EMOJI.map(emoji => <button key={emoji} type="button" disabled={disabled} onClick={() => { if (list.current) list.current.open = false; onPick(emoji); }}>{emoji}</button>)}</div>
  </details>;
}
function closeOutside({ currentTarget: menu }: { currentTarget: HTMLDetailsElement }) {
  if (!menu.open) return;
  const away = (event: PointerEvent) => {
    if (menu.contains(event.target as Node)) return;
    menu.open = false;
    document.removeEventListener("pointerdown", away);
  };
  document.addEventListener("pointerdown", away);
}
/** What someone can do with a message. It closes once something is chosen. */
export function MessageMenu({ author, children }: { author: string; children: ReactNode }) {
  return <details className={styles.menu} onToggle={closeOutside} onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}>
    <summary aria-label={`Message actions for ${author}`}>•••</summary>
    <div onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>{children}</div>
  </details>;
}

export function EditMessage({ content, title, limit, onSave, onCancel }: { content: string; title: string | null; limit: number; onSave: (content: string, title: string | undefined) => Promise<string | null>; onCancel: () => void }) {
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setProblem(await onSave(String(form.get("content")).replace(/\r\n/g, "\n"), title === null ? undefined : String(form.get("title")))); setBusy(false);
  }
  return <form className={styles.edit} onSubmit={save} onKeyDown={event => { if (event.key === "Escape") onCancel(); }}>
    {title !== null && <input name="title" aria-label="Title" defaultValue={title} required minLength={3} maxLength={TITLE_LIMIT} disabled={busy} />}
    <textarea name="content" aria-label="Edit message" defaultValue={content} required maxLength={limit} rows={3} disabled={busy} autoFocus />
    <div className={styles.toolRow}><button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button><button type="button" disabled={busy} onClick={onCancel}>Cancel</button></div>
    {problem && <p role="alert">{problem}</p>}
  </form>;
}

/** Search, mute and hide for the open conversation. The parent gives it the conversation as its key, so a search never carries over. */
export function ConversationTools({ home, roomSlug, post, state, direct, change, onHidden, onShow, children }: {
  home: ChatHome; roomSlug: string; post: number | null; state?: RoomState; direct: boolean; change: ReturnType<typeof usePulse>["change"]; onHidden: () => void; onShow: (message: FoundMessage) => Promise<string | null>; children?: ReactNode;
}) {
  const [words, setWords] = useState(""), topic = Boolean(state?.board) && !post;
  const [found, setFound] = useState<FoundMessage[] | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  const work = async (task: () => Promise<string | null>) => { if (busy) return; setBusy(true); setProblem(null); try { setProblem(await task()); } finally { setBusy(false); } };
  const search = (event: FormEvent) => {
    event.preventDefault();
    void work(async () => {
      const result = await searchMessagesAction(home, { roomSlug, search: words, post }).catch(() => null);
      setFound(result?.ok ? result.data : null);
      return result?.ok ? null : result?.error.message ?? "The search didn’t reach the server. Try again.";
    });
  };
  const label = topic ? "Search this topic" : "Search this conversation";
  return <div className={styles.tools}>
    <div className={styles.toolRow}>
      <form role="search" onSubmit={search} className={styles.search}><input type="search" aria-label={label} value={words} onChange={event => { setWords(event.target.value); if (!event.target.value) setFound(null); }} minLength={2} maxLength={100} placeholder={label} /><button type="submit" disabled={busy || words.trim().length < 2}>Search</button></form>
      <button type="button" disabled={busy || !state} title={state?.muted ? "Count new messages here again" : "Stop counting new messages here"} onClick={() => void work(() => change(roomSlug, { muted: !state?.muted }))}>{state?.muted ? "Unmute" : "Mute"}</button>
      {direct && <button type="button" disabled={busy || !state} title="Hide until a new message" onClick={() => void work(async () => { const refused = await change(roomSlug, { hidden: true }); if (!refused) onHidden(); return refused; })}>Hide</button>}
      {children}
    </div>
    {problem && <p role="alert">{problem}</p>}
    {found && <div className={styles.toolRow}><small>{found.length === 50 ? "The newest 50 are shown. Add another word to narrow it down." : found.length ? `${found.length} found` : "Nothing here matches."}</small><button type="button" onClick={() => { setFound(null); setWords(""); }}>Close search</button></div>}
    {found && found.length > 0 && <ul className={styles.found} aria-label="Messages found">{found.map(message => <li key={message.id}><button type="button" disabled={busy} onClick={() => void work(() => onShow(message))}><strong>{message.author}</strong> <time dateTime={message.createdAt}>{when(message.createdAt)}</time>{topic && message.title && <em> in {message.title}</em>}<span>{message.content}</span></button></li>)}</ul>}
  </div>;
}
