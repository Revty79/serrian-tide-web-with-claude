"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import styles from "./platform.module.css";

/** Sends one file straight to storage and shows how far along it is. */
export function FileUpload({ product, purpose, accept, label, note }: { product: string; purpose: "content" | "cover"; accept: string; label: string; note: string }) {
  const router = useRouter(), id = useId();
  const [progress, setProgress] = useState<number | null>(null), [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  function send(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    setResult(null); setProgress(0);
    const request = new XMLHttpRequest();
    request.open("PUT", "/api/store/files?" + new URLSearchParams({ product, name: file.name, purpose }));
    request.upload.onprogress = event => setProgress(event.total ? Math.round(event.loaded / event.total * 100) : 0);
    request.onloadend = () => {
      setProgress(null); input.value = "";
      let message = "The upload didn’t finish. Try again.";
      try { message = JSON.parse(request.responseText).message ?? message; } catch { /* Keep the general message. */ }
      const ok = request.status === 200;
      setResult({ ok, message: ok ? `${file.name} was added.` : message });
      if (ok) router.refresh();
    };
    request.send(file);
  }
  return <div className={styles.field}>
    <label htmlFor={id}>{label}</label>
    <input id={id} type="file" accept={accept} disabled={progress !== null} onChange={event => send(event.currentTarget)} />
    <small>{note}</small>
    {progress !== null && <div className={styles.meter} role="progressbar" aria-label="Upload" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: progress + "%" }} /></div>}
    {result && <p className={styles.message} data-ok={result.ok} role={result.ok ? "status" : "alert"}>{result.message}</p>}
  </div>;
}
