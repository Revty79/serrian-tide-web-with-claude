"use client";

import { useRouter } from "next/navigation";
import { createContext, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "../action";
import styles from "./platform.module.css";

type Action = (previous: ActionResult | null, form: FormData) => Promise<ActionResult>;

const Said = createContext<((message: string) => void) | null>(null);
const Message = ({ ok, children }: { ok: boolean; children: string }) => <p className={`${styles.message} ${styles.wide}`} data-ok={ok} role={ok ? "status" : "alert"}>{children}</p>;

/** For a form that leaves the page once its work is done: what it said stays here. */
export function KeepSaid({ children }: { children: ReactNode }) {
  const [said, say] = useState("");
  return <Said value={say}>{said && <Message ok>{said}</Message>}{children}</Said>;
}

/** A form that keeps what was typed when something needs fixing, and says what happened. */
export function ActionForm({ action, children, className, reset = false, goTo }: {
  action: Action; children: ReactNode; className?: string; reset?: boolean; goTo?: string;
}) {
  const say = useContext(Said), done = useRef("");
  const [result, run] = useActionState(say ? async (previous: ActionResult | null, sent: FormData) => {
    const answer = await action(previous, sent); done.current = answer.ok ? answer.message : "";
    return answer;
  } : action, null);
  useEffect(() => () => { if (done.current) say?.(done.current); }, [say]);
  const form = useRef<HTMLFormElement>(null), router = useRouter();
  // React clears a form after its action. Put the values back unless it succeeded and should clear.
  const typed = useRef<[string, string][]>([]);
  useEffect(() => {
    if (!result) return;
    if (result.ok && goTo) { router.push(goTo.replace(":id", result.id ?? "")); return; }
    if (result.ok && reset) return;
    if (result.ok) return;
    for (const [name, value] of typed.current) {
      const control = form.current?.elements.namedItem(name);
      if (control instanceof HTMLInputElement && (control.type === "file" || control.type === "hidden")) continue;
      if (control instanceof HTMLInputElement && control.type === "checkbox") control.checked = true;
      else if (control) (control as unknown as HTMLInputElement).value = value;
    }
  }, [result, goTo, reset, router]);
  return <form ref={form} action={run} className={className ?? styles.stack}
    onSubmit={event => { typed.current = [...new FormData(event.currentTarget)].filter((entry): entry is [string, string] => typeof entry[1] === "string"); }}>
    {children}
    {result && <Message ok={result.ok}>{result.message}</Message>}
  </form>;
}

/** Asks once more before anything that is hard to reverse. */
export function Submit({ children, tone, small, confirm, disabled, name, value }: {
  children: ReactNode; tone?: "primary" | "danger"; small?: boolean; confirm?: string; disabled?: boolean; name?: string; value?: string;
}) {
  const { pending } = useFormStatus();
  const [asking, setAsking] = useState(false);
  const look = `${styles.button} ${tone ? styles[tone] : ""} ${small ? styles.small : ""}`;
  if (confirm && !asking) return <button type="button" className={look} disabled={disabled || pending} onClick={() => setAsking(true)}>{children}</button>;
  return <span className={styles.row}>
    {confirm && <span className={styles.quiet}>{confirm}</span>}
    <button type="submit" className={look} disabled={disabled || pending} name={name} value={value}>{pending ? "Working…" : confirm ? "Yes, " + String(children).toLowerCase() : children}</button>
    {confirm && !pending && <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => setAsking(false)}>Cancel</button>}
  </span>;
}
