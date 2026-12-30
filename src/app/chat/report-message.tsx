"use client";

import { useId, useState, type FormEvent } from "react";
import { report } from "@/app/commons/actions";
import styles from "./chat.module.css";

/** Sends one message to the site's staff. The server copies the text and checks the reporter can see it. */
export function ReportMessage({ messageId, roomSlug, author, onDone }: { messageId: number; roomSlug: string; author: string; onDone: (message: string, blocked: boolean) => void }) {
  const [open, setOpen] = useState(false), [sending, setSending] = useState(false), [problem, setProblem] = useState("");
  const note = useId();
  if (!open) return <button type="button" className={styles.reportButton} onClick={() => setOpen(true)} aria-label={`Report message from ${author}`}>Report</button>;
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget), block = form.get("block") === "on";
    setSending(true); setProblem("");
    try {
      const result = await report({ roomSlug, messageId, reason: String(form.get("reason")), block });
      if (result.ok) { setOpen(false); onDone(result.message, block); } else setProblem(result.message);
    } catch { setProblem("The report could not be sent. Check your connection and try again."); }
    setSending(false);
  }
  return <form className={styles.deleteConfirm} onSubmit={send}>
    <strong>Report this message?</strong>
    <label className={styles.moderationReason}><span>What’s wrong with it</span><input name="reason" required minLength={3} maxLength={500} disabled={sending} aria-describedby={note} autoFocus /><small id={note}>Staff will see this message and your name.</small></label>
    <label className={styles.reportBlock}><input type="checkbox" name="block" disabled={sending} /> Also block {author}</label>
    <span className={styles.deleteConfirmButtons}><button type="submit" disabled={sending}>{sending ? "Sending…" : "Send report"}</button><button type="button" onClick={() => setOpen(false)} disabled={sending}>Cancel</button></span>
    {problem && <span className={styles.inlineError} role="alert">{problem}</span>}
  </form>;
}
