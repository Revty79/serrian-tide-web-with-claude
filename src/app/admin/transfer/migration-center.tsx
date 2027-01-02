"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Picks, TransferCheck, TransferCommand, TransferJob, TransferReport, TransferStatus } from "@/platform/transfer/model";
import { ActionForm, KeepSaid, Submit } from "@/platform/ui/action-form";
import { Badge, bytes, Empty, Facts, Notice, Panel, styles, Table } from "@/platform/ui/parts";
import { beginTransfer, remove } from "./actions";
import { ChooseRecords } from "./choose-records";

type Current = { job: TransferJob; status: TransferStatus };
const TOKEN = "serrian-transfer-token";
const number = (value = 0) => value.toLocaleString("en-US");
const TITLES: Record<TransferCommand, string> = {
  rehearse: "Checking the copy", review: "Working out your choices", choose: "Bringing what you chose", replace: "Copying everything", update: "Bringing in changes", compare: "Comparing both sites", files: "Copying files", undo: "Undoing the transfer",
};
const DONE: Record<TransferCommand, string> = {
  rehearse: "Check finished", review: "Your choices are worked out", choose: "Your choices are here", replace: "Everything was copied", update: "Changes were brought in", compare: "Comparison finished", files: "Files were copied", undo: "The transfer was undone",
};

export function MigrationCenter({ backups, live, check, initial }: { check: TransferCheck | null; backups: { name: string; bytes: number; modified: string }[]; live: string | null; initial: Current | null }) {
  const router = useRouter();
  const [picked, setSource] = useState(initial?.job.source ?? ""), has = (name?: string) => name === "live" ? !!live : backups.some(file => file.name === name);
  const source = has(picked) ? picked : backups[0]?.name ?? (live ? "live" : "");
  const [current, setCurrent] = useState(initial);
  const [signedOut, setSignedOut] = useState(false);
  const [problem, setProblem] = useState("");
  const [upload, setUpload] = useState<number | null>(null);
  const running = current?.status.state === "running";

  const poll = useCallback(async () => {
    try {
      for (let attempt = 0; ; attempt++) {
        const response = await fetch("/api/admin/transfer", { headers: { "x-transfer-token": sessionStorage.getItem(TOKEN) ?? "" }, cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json() as { signedIn: boolean; current: Current | null };
        // Right after the switch the site may need a moment to recognize someone who is still signed in.
        if (data.current?.status.state !== "running" && !data.signedIn && attempt < 3) { await new Promise(resolve => setTimeout(resolve, 800)); continue; }
        setCurrent(data.current);
        if (data.current?.status.state !== "running") { setSignedOut(!data.signedIn); if (data.signedIn) router.refresh(); }
        return;
      }
    } catch { /* The site may be moving to the new database. Keep trying. */ }
  }, [router]);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(poll, 1500);
    return () => clearInterval(timer);
  }, [running, poll]);

  async function begin(command: TransferCommand, options: Parameters<typeof beginTransfer>[1]) {
    setProblem("");
    const result = await beginTransfer(command, options);
    if (!result.token) { setProblem(result.message ?? "The transfer didn’t start."); return; }
    sessionStorage.setItem(TOKEN, result.token);
    setCurrent({ job: { id: "", command, source: options.source ?? "", startedAt: new Date().toISOString() }, status: { state: "running", steps: [] } });
  }
  useEffect(() => { startUndo.current = run => begin("undo", { run, confirmation: "UNDO" }); return () => { startUndo.current = null; }; });

  function add(file: File) {
    setProblem(""); setUpload(0);
    const request = new XMLHttpRequest();
    request.open("PUT", "/api/admin/transfer");
    request.setRequestHeader("x-file-name", encodeURIComponent(file.name));
    request.upload.onprogress = event => setUpload(event.total ? Math.round(event.loaded / event.total * 100) : 0);
    request.onloadend = () => {
      setUpload(null);
      if (request.status === 200) { setSource(file.name); router.refresh(); return; }
      let message = "The upload didn’t finish. Try again.";
      try { message = JSON.parse(request.responseText).message; } catch { /* Keep the general message. */ }
      setProblem(message);
    };
    request.send(file);
  }

  const status = current?.status, report = status?.report;
  // The check stays on screen while someone chooses, and after the page is opened again.
  const checked = check?.source === source && !(running && current?.job.command === "rehearse") ? check.report : undefined, reviewing = current?.job.command === "review";
  // What a check found in a backup goes away with that backup.
  const gone = current?.job.command === "rehearse" && !running && !has(current.job.source);
  return <>
    <Panel id="transfer-source" title="1. Choose the original data">
      <div className={styles.stack}>
        {!backups.length && !live && <Notice>
          Make a backup of the original database on the computer where it runs, then add the file here:
          <code style={{ display: "block", marginTop: ".4rem", overflowWrap: "anywhere" }}>pg_dump -h localhost -U postgres -d serrian_tide_dev -Fc -f serrian_tide_dev.dump</code>
        </Notice>}
        <KeepSaid>{(backups.length > 0 || live) && <div role="radiogroup" aria-label="Source" className={styles.stack}>
          {live && <label className={styles.check}><input type="radio" name="source" checked={source === "live"} disabled={running} onChange={() => setSource("live")} /><span>{live}<small>Live connection, reading only</small></span></label>}
          {backups.map(file => <div key={file.name} role="group" aria-label={file.name} className={`${styles.row} ${styles.between}`}>
            <label className={styles.check}><input type="radio" name="source" checked={source === file.name} disabled={running} onChange={() => setSource(file.name)} /><span>{file.name}<small>{bytes(file.bytes)}, {file.modified}</small></span></label>
            <ActionForm action={remove}><input type="hidden" name="name" value={file.name} />
              <Submit small tone="danger" disabled={running} confirm="Deletes this file here. What you already brought over stays.">Remove</Submit></ActionForm>
          </div>)}
        </div>}</KeepSaid>
        <div className={styles.row}>
          <button type="button" className={`${styles.button} ${styles.primary}`} disabled={!source || running} onClick={() => begin("rehearse", { source })}>Check this copy</button>
          <label className={styles.button}>{upload === null ? "Add a backup file" : `Uploading ${upload}%`}
            <input type="file" accept=".dump" hidden disabled={upload !== null || running} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) add(file); }} /></label>
        </div>
        {problem && <p className={styles.message} data-ok="false" role="alert">{problem}</p>}
      </div>
    </Panel>

    {current && status && !reviewing && !gone && <Panel title={running ? TITLES[current.job.command] : status.state === "done" ? DONE[current.job.command] : "The transfer stopped"}
      actions={<Badge tone={running ? "violet" : status.state === "done" ? "good" : "bad"}>{running ? "Running" : status.state === "done" ? "Done" : "Stopped"}</Badge>}>
      <div className={styles.stack} aria-live="polite">
        {running && <ul className={styles.lines}>{(status.steps.length ? status.steps : ["Starting"]).map((step, index, all) => <li key={index}><span className={index === all.length - 1 ? styles.strong : styles.quiet}>{step}</span><span className={styles.quiet}>{index === all.length - 1 ? "…" : "✓"}</span></li>)}</ul>}
        {status.state === "failed" && <Notice tone="bad"><p style={{ whiteSpace: "pre-line" }}>{status.message}</p></Notice>}
        {signedOut && status.state === "done" && <Notice tone="good">Your site now runs on the copied data. <a href="/login">Sign in with your original username and password</a>.</Notice>}
        {report && <Report command={current.job.command} report={report} />}
      </div>
    </Panel>}

    {checked && <Choices key={source} report={checked} review={reviewing ? status ?? null : null} busy={running} begin={(command, options) => begin(command, { ...options, source })} />}
    <Files busy={running} begin={folder => begin("files", { folder })} />
  </>;
}

function Report({ command, report }: { command: TransferCommand; report: TransferReport }) {
  const unused = report.notUsed ?? [], missing = report.stored?.filter(entry => entry.missing) ?? [];
  return <>
    {report.headline && command !== "update" && report.added === undefined && <Facts figures items={Object.entries(report.headline).filter(([, count]) => count).map(([label, count]) => [label, number(count)])} />}
    {report.credentials && <p>{report.credentials.compatible === report.credentials.total
      ? `All ${number(report.credentials.total)} passwords will keep working.` : `${number(report.credentials.compatible)} of ${number(report.credentials.total)} passwords will keep working. The others need password recovery.`}</p>}
    {!!report.orphans?.length && <Notice tone="warn">Some records point to records that no longer exist: {report.orphans.map(entry => `${entry.table.replaceAll("_", " ")} (${entry.count})`).join(", ")}. A full copy stops until this is resolved.</Notice>}
    {unused.length > 0 && <Notice tone="warn">This site has no place for some records, so they stay behind: {unused.map(entry => `${entry.table.replaceAll("_", " ")}${entry.column ? ` (${entry.column.replaceAll("_", " ")})` : ""}: ${number(entry.records)}`).join(", ")}. They remain safe in the original.</Notice>}
    {(command === "update" || (command === "choose" && report.added !== undefined)) && <Facts figures items={[["New records", number(report.added)], ["Updated records", number(report.changed)], ["Kept as they are here", number(Number(report.conflicts ?? 0))]]} />}
    {command === "replace" && <p>{number(report.records)} records were copied and checked one by one.{report.leftBehind?.length ? ` These accounts stayed in the recovery copy: ${report.leftBehind.join(", ")}.` : ""}</p>}
    {command === "choose" && <>
      <p>{report.added === undefined ? `${number(report.records)} records were copied and checked one by one.` : `${number(report.confirmed)} records were checked one by one.`}{report.reassigned ? ` ${number(report.reassigned)} library records whose maker stayed behind are now in the Website Owner’s name.` : ""}</p>
      {report.leftOut && <p className={styles.quiet}>Left out: {Object.entries(report.leftOut).map(([label, count]) => `${number(count)} ${label}`).join(", ")}.</p>}
      <p>To bring more, check the copy again and tick what you want.</p>
    </>}
    {command === "compare" && (report.differences?.length ? <Table label="Differences" head={["Table", { label: "Missing here", right: true }, { label: "Different", right: true }, { label: "Only here", right: true }]}>
      {report.differences.map(entry => <tr key={entry.table}><td>{entry.table.replaceAll("_", " ")}</td><td data-align="right">{number(entry.missing)}</td><td data-align="right">{number(entry.altered)}</td><td data-align="right">{number(entry.extra)}</td></tr>)}
    </Table> : <Notice tone="good">All {number(report.records)} records match.</Notice>)}
    {report.files && <Table label="Copied files" head={["Folder", { label: "Copied", right: true }, { label: "Already here", right: true }, { label: "Problems", right: true }]}>
      {report.files.map(entry => <tr key={entry.folder}><td>{entry.folder}{entry.problems.slice(0, 5).map(text => <small key={text}>{text}</small>)}</td><td data-align="right">{number(entry.copied)}</td><td data-align="right">{number(entry.present)}</td><td data-align="right">{number(entry.problems.length)}</td></tr>)}
    </Table>}
    {missing.length > 0 && <Notice tone="warn">Some uploaded files are not on this computer yet: {missing.map(entry => `${number(entry.missing)} ${entry.label}`).join(", ")}. Copy the original storage folder below.</Notice>}
  </>;
}

function Choices({ report, review, busy, begin }: { report: TransferReport; review: TransferStatus | null; busy: boolean; begin: (command: TransferCommand, options: { owner?: string; leaveBehind?: boolean; confirmation?: string; picks?: Picks }) => void }) {
  const [mode, setMode] = useState<"choose" | "replace" | "update">("choose");
  const [owner, setOwner] = useState(report.administrators?.[0] ?? "");
  const [leave, setLeave] = useState(false), [typed, setTyped] = useState("");
  const phrase = mode === "replace" ? "COPY EVERYTHING" : "UPDATE", local = report.localAccounts ?? [], groups = report.update?.groups ?? {};
  return <Panel id="transfer-choices" title="2. Choose what to do">
    <div className={styles.stack}>
      <div role="radiogroup" aria-label="Transfer kind">
        <label className={styles.check}><input type="radio" name="mode" checked={mode === "choose"} disabled={busy} onChange={() => setMode("choose")} /><span>Choose what to bring<small>Tick single records or whole libraries, such as your Races and one Campaign.</small></span></label>
        <label className={styles.check}><input type="radio" name="mode" checked={mode === "replace"} disabled={busy} onChange={() => setMode("replace")} /><span>Copy everything<small>This site becomes an exact copy of the original. What is here now moves to a recovery copy.</small></span></label>
        <label className={styles.check}><input type="radio" name="mode" checked={mode === "update"} disabled={busy} onChange={() => setMode("update")} /><span>Bring in changes<small>Adds new records and updates ones you haven’t edited here. Your edits here always stay.</small></span></label>
      </div>
      {mode === "choose" ? <ChooseRecords report={report} review={review} busy={busy} begin={begin} /> : mode === "update" ? <Table label="What an update brings in" head={["Area", { label: "New", right: true }, { label: "Updated", right: true }, { label: "Needs review", right: true }]}>
        {Object.entries(groups).filter(([, count]) => count.add + count.change + count.conflicts > 0).map(([name, count]) => <tr key={name}><td>{name}</td><td data-align="right">{number(count.add)}</td><td data-align="right">{number(count.change)}</td><td data-align="right">{number(count.conflicts)}</td></tr>)}
        {!report.update || report.update.total.add + report.update.total.change + report.update.total.conflicts === 0 ? <tr><td colSpan={4}><Empty>Nothing new to bring in.</Empty></td></tr> : null}
      </Table> : <>
        {report.administrators?.length ? <label className={styles.field} style={{ maxWidth: "24rem" }}>Your account on the original site
          <select value={owner} onChange={event => setOwner(event.target.value)}>{report.administrators.map(name => <option key={name}>{name}</option>)}</select>
          <small>This administrator becomes the Website Owner. You sign in with its original password.</small></label>
          : <Notice tone="warn">The original has no administrator account. After copying, choose the Website Owner on the server: <code>./serrian owner username</code>, or <code>npm run owner -- username</code> without Docker.</Notice>}
        {local.length > 0 && <label className={styles.check}><input type="checkbox" checked={leave} onChange={event => setLeave(event.target.checked)} /><span>Leave accounts made only on this site behind<small>{local.join(", ")}. They stay in the recovery copy.</small></span></label>}
      </>}
      {mode !== "choose" && <div className={styles.toolbar} style={{ marginBottom: 0 }}>
        <label className={styles.field}>Type {phrase} to confirm<input value={typed} onChange={event => setTyped(event.target.value)} autoComplete="off" /></label>
        <button type="button" className={`${styles.button} ${styles.primary}`} disabled={busy || typed !== phrase || (mode === "replace" && ((local.length > 0 && !leave) || !!report.orphans?.length))}
          onClick={() => begin(mode, { confirmation: phrase, ...(mode === "replace" ? { owner: owner || undefined, leaveBehind: leave } : {}) })}>{mode === "replace" ? "Copy everything" : "Bring in changes"}</button>
      </div>}
    </div>
  </Panel>;
}

function Files({ busy, begin }: { busy: boolean; begin: (folder: string) => void }) {
  const [folder, setFolder] = useState("");
  return <Panel title="Uploaded artwork" note="A database backup doesn’t include uploaded artwork. Copy the original site’s storage folder as well.">
    <div className={styles.toolbar} style={{ marginBottom: 0 }}>
      <label className={styles.field}>Original storage folder on this computer<input value={folder} onChange={event => setFolder(event.target.value)} placeholder="D:\original-site\storage" /></label>
      <button type="button" className={styles.button} disabled={busy || !folder.trim()} onClick={() => begin(folder.trim())}>Copy files</button>
    </div>
  </Panel>;
}

// The history table is rendered by the server; its Undo button reports through the same progress panel.
const startUndo: { current: ((run: string) => void) | null } = { current: null };
export function UndoTransfer({ run }: { run: string }) {
  const [asking, setAsking] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  if (!asking) return <button type="button" ref={button} className={`${styles.button} ${styles.small}`} onClick={() => setAsking(true)}>Undo</button>;
  return <span className={styles.row}><span className={styles.quiet}>Changes made since then move to a recovery copy.</span>
    <button type="button" className={`${styles.button} ${styles.small} ${styles.danger}`} onClick={() => { setAsking(false); startUndo.current?.(run); }}>Undo transfer</button>
    <button type="button" className={`${styles.button} ${styles.small}`} onClick={() => setAsking(false)}>Cancel</button></span>;
}
