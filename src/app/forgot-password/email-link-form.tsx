"use client";

import { useState, type FormEvent } from "react";
import styles from "@/components/auth-card.module.css";
import { CredentialForm } from "@/components/credential-form";
import { authClient } from "@/lib/auth-client";

export function EmailLinkForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setSent(false);
    setPending(true);
    try {
      const result = await authClient.requestPasswordReset({ email: email.trim() });
      if (result.error) setError(result.error.status === 429 ? "You asked several times already. Wait a few minutes before trying again."
        : result.error.status === 400 ? "Enter a whole email address." : "Unable to ask for a link. Please try again.");
      else setSent(true);
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <div className={styles.choice}><CredentialForm className={styles.fields} onSubmit={submit}>
    <div className={styles.field}>
      <label htmlFor="reset-email">Email of your account</label>
      <input id="reset-email" name="email" type="email" autoComplete="email" maxLength={254} required disabled={pending} value={email} onChange={(event) => setEmail(event.target.value)} />
    </div>
    {/* The same words whether or not the address has an account. */}
    {sent ? <p role="status" className={styles.pass}>If an account uses this address, a link is on its way. It works once, for an hour. Look among your junk mail too.</p> : null}
    {error ? <p role="alert" className={styles.error}>{error}</p> : null}
    <button type="submit" className={styles.submit} disabled={pending}>{pending ? "Asking..." : "Email me a link"}</button>
  </CredentialForm></div>;
}
