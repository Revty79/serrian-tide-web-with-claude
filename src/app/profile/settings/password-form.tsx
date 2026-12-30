"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CredentialForm } from "@/components/credential-form";
import { PasswordInput } from "@/components/password-input";
import { authClient } from "@/lib/auth-client";
import styles from "@/platform/ui/platform.module.css";

/** Goes through the sign-in system itself, which checks the current password and limits repeated tries. */
export function PasswordForm() {
  const router = useRouter(), [pending, setPending] = useState(false), [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, values = new FormData(form), next = String(values.get("next"));
    if (next !== values.get("again")) { setResult({ ok: false, message: "The two new passwords are different." }); return; }
    setPending(true); setResult(null);
    const { error } = await authClient.changePassword({ currentPassword: String(values.get("current")), newPassword: next, revokeOtherSessions: values.get("others") === "on" }).catch(() => ({ error: { status: 0, code: "" } }));
    setPending(false);
    if (!error) { form.reset(); setResult({ ok: true, message: "Your password is changed." }); router.refresh(); return; }
    setResult({ ok: false, message: error.status === 429 ? "Too many tries. Wait a moment, then try again."
      : error.code === "INVALID_PASSWORD" ? "Your current password isn’t right." : error.code === "PASSWORD_TOO_SHORT" ? "Use at least 8 characters." : "Your password wasn’t changed. Try again." });
  }
  return <CredentialForm onSubmit={change} className={styles.stack}>
    <div className={styles.field}><label htmlFor="current-password">Current password</label><PasswordInput id="current-password" label="current password" name="current" autoComplete="current-password" required disabled={pending} /></div>
    <div className={styles.field}><label htmlFor="new-password">New password</label><PasswordInput id="new-password" label="new password" name="next" autoComplete="new-password" required minLength={8} maxLength={128} disabled={pending} /><small>At least 8 characters.</small></div>
    <div className={styles.field}><label htmlFor="again-password">New password again</label><PasswordInput id="again-password" label="new password again" name="again" autoComplete="new-password" required minLength={8} maxLength={128} disabled={pending} /></div>
    <label className={styles.check}><input type="checkbox" name="others" defaultChecked /><span>Sign out my other devices</span></label>
    <div><button className={`${styles.button} ${styles.primary}`} disabled={pending}>{pending ? "Working…" : "Change password"}</button></div>
    {result && <p className={styles.message} data-ok={result.ok} role={result.ok ? "status" : "alert"}>{result.message}</p>}
  </CredentialForm>;
}
