"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { listPostsAction } from "@/app/commons/reading-actions";
import { postChatMessageAction } from "@/app/chat/scoped-actions";
import { CHAT_CONTENT_MAX_LENGTH } from "@/features/chat/chat";
import { type ChatSubmissionIdentity, createChatClientRequestId, getChatSubmissionIdentity } from "@/features/chat/chat-interface";
import { type BoardPost, type OpenPost, TITLE_LIMIT } from "@/platform/community/pulse";
import { EmojiPicker, when } from "./commons-extras";
import styles from "./commons-center.module.css";

export type BoardDrafts = Map<string, { title: string; content: string }>;
const COMMONS = { kind: "commons" } as const;

/** One topic of the board: its posts, and a form to add one. `signal` changes whenever something was written in it. */
export function Board({ roomSlug, writable, signal, drafts, onOpen }: { roomSlug: string; writable: boolean; signal: number; drafts: BoardDrafts; onOpen: (post: OpenPost) => void }) {
  const [posts, setPosts] = useState<BoardPost[] | null>(null), [more, setMore] = useState(false), [problem, setProblem] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(() => drafts.get(roomSlug) ?? null), [refused, setRefused] = useState<string | null>(null);
  const identity = useRef<ChatSubmissionIdentity | null>(null), body = useRef<HTMLTextAreaElement>(null), older = useRef(false);

  const load = useCallback(async (before: number | null) => {
    const result = await listPostsAction({ roomSlug, before }).catch(() => null);
    if (!result?.ok) { setProblem(result?.error.message ?? "The board didn’t load. Check your connection and try again."); return; }
    const page = result.data, newest = before === null, keepOlder = newest && older.current && page.more;
    setProblem(null);
    // A post that was just answered moves to the top. Older pages that were already open stay open below.
    setPosts(current => { const kept = (current ?? []).filter(post => !page.posts.some(fresh => fresh.id === post.id)); return newest ? [...page.posts, ...(keepOlder ? kept : [])] : [...kept, ...page.posts]; });
    if (!keepOlder) setMore(page.more);
    older.current = !newest || keepOlder;
  }, [roomSlug]);
  useEffect(() => { const timer = window.setTimeout(() => void load(null), signal ? 250 : 0); return () => window.clearTimeout(timer); }, [load, signal]);

  const write = (next: { title: string; content: string } | null) => { if (next) drafts.set(roomSlug, next); else drafts.delete(roomSlug); setDraft(next); setRefused(null); };
  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    setBusy(true); setRefused(null);
    identity.current = getChatSubmissionIdentity(identity.current, `${draft.title}\n${draft.content}`, () => createChatClientRequestId(window.crypto.getRandomValues(new Uint8Array(16))));
    const result = await postChatMessageAction(COMMONS, { roomSlug, title: draft.title, content: draft.content, clientRequestId: identity.current.clientRequestId }).catch(() => null);
    setBusy(false);
    if (!result?.ok) { setRefused(result?.error.message ?? "Your post didn’t reach the server. Check your connection and try again."); return; }
    write(null); identity.current = null;
    onOpen({ id: result.data.message.id, title: draft.title, open: true });
  }

  return <div className={styles.board}>
    {writable && !draft && <button type="button" className={styles.newPost} onClick={() => write({ title: "", content: "" })}>+ New Post</button>}
    {writable && draft && <form className={styles.postForm} onSubmit={publish}>
      <label>Title<input value={draft.title} onChange={event => write({ ...draft, title: event.target.value })} required minLength={3} maxLength={TITLE_LIMIT} disabled={busy} autoFocus /></label>
      <label>Post<textarea ref={body} value={draft.content} onChange={event => write({ ...draft, content: event.target.value })} required maxLength={CHAT_CONTENT_MAX_LENGTH} rows={5} disabled={busy} /></label>
      <div className={styles.postFormFoot}><EmojiPicker disabled={busy} onPick={emoji => { write({ ...draft, content: (draft.content + emoji).slice(0, CHAT_CONTENT_MAX_LENGTH) }); body.current?.focus(); }} />
        <small>{draft.content.length} / {CHAT_CONTENT_MAX_LENGTH}</small><button type="button" disabled={busy} onClick={() => write(null)}>Cancel</button><button type="submit" className={styles.primary} disabled={busy || draft.title.trim().length < 3 || !draft.content.trim()}>{busy ? "Posting…" : "Post"}</button></div>
      {refused && <p role="alert">{refused}</p>}
    </form>}
    {problem && <p role="alert">{problem} <button type="button" onClick={() => void load(null)}>Try again</button></p>}
    {posts === null ? !problem && <p className={styles.quiet} role="status">Loading posts…</p>
      : !posts.length ? <p className={styles.quiet}><strong>No posts yet</strong>{writable ? "Start the first one." : "New posts will appear here."}</p>
      : <ul className={styles.posts} aria-label="Posts">{posts.map(post => <li key={post.id} data-unread={post.unread}><button type="button" onClick={() => onOpen({ id: post.id, title: post.title, open: true })}>
          <strong>{post.unread && <span className={styles.fresh}>New</span>}{post.title}</strong>
          <span>{post.excerpt}</span>
          <small>{post.author} · <time dateTime={post.createdAt}>{when(post.createdAt)}</time>{post.replies > 0 ? <> · {post.replies} {post.replies === 1 ? "reply" : "replies"} · last from {post.last.author}, <time dateTime={post.last.at}>{when(post.last.at)}</time></> : " · No replies yet"}</small>
        </button></li>)}</ul>}
    {more && posts && <button type="button" className={styles.newPost} disabled={busy} onClick={async () => { setBusy(true); await load(posts.at(-1)!.last.id); setBusy(false); }}>Load older posts</button>}
  </div>;
}
