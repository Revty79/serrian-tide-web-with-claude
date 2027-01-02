"use client";

import { useActionState, useState } from "react";
import { Submit } from "@/platform/ui/action-form";
import { styles } from "@/platform/ui/parts";
import { helpSignIn } from "../actions";

/** For someone who can't get into their email and has no recovery code. */
export function PasswordLink({ userId }: { userId: string }) {
  const [result, run] = useActionState(helpSignIn, null), [copied, setCopied] = useState("");
  const copy = async (link: string) => {
    try { await navigator.clipboard.writeText(link); setCopied(link); } catch { setCopied(""); }
  };
  return <details className={styles.details}><summary>Help them choose a new password</summary>
    <form action={run} className={styles.stack}>
      <p className={styles.quiet}>Make sure first that it is really them. Whoever has the link gets into the account. Their old password works until they use it.</p>
      <input type="hidden" name="userId" value={userId} />
      <label className={styles.field}>Reason<input name="reason" required minLength={3} maxLength={500} autoComplete="off" /></label>
      <div><Submit>Make a link</Submit></div>
      {result && <p className={styles.message} data-ok={result.ok} role={result.ok ? "status" : "alert"}>{result.message}</p>}
      {result?.link && <div className={styles.row}>
        <input style={{ flex: "1 1 14rem", minWidth: 0 }} aria-label="Link to choose a new password" readOnly value={result.link} onFocus={event => event.currentTarget.select()} />
        <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => copy(result.link)}>{copied === result.link ? "Copied" : "Copy"}</button>
      </div>}
    </form>
  </details>;
}
