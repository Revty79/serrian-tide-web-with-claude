import type { Metadata } from "next";
import { pageMember } from "@/platform/authority/access";
import { currentTransfer, lastCheck, listBackups, liveSourceName, transferHistory } from "@/platform/transfer/service";
import { Badge, day, Empty, moment, Page, Panel, styles, Table } from "@/platform/ui/parts";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { settle } from "./actions";
import { MigrationCenter, UndoTransfer } from "./migration-center";

export const metadata: Metadata = { title: "Migration Center | Serrian Tide" };

const KINDS: Record<string, string> = {
  "both-changed": "Edited on both sites", "different-record": "Different record", "duplicate": "Already in use",
  "missing-parent": "Missing related record", "removed-here": "Removed here",
};

export default async function TransferPage() {
  await pageMember("transfer.run");
  const [backups, history, current, check] = await Promise.all([listBackups(), transferHistory(), currentTransfer(), lastCheck()]);
  return <Page title="Migration Center" eyebrow="Website Owner" scene="office-migration"
    intro="Bring accounts, Campaigns, Characters, Worlds and libraries over from the original site. The original is only read, never changed."
    steps={[
      { title: "Bring your work across", content: "The original site stays untouched. Everything happens on a copy first." },
      { target: "transfer-source", title: "Choose a source", content: "Pick a backup of the original database, or a live connection if one is set up." },
      { target: "transfer-choices", title: "Bring what you want", content: "After the check, tick single records, whole libraries or everything. You see what comes with them before anything changes." },
      { target: "transfer-history", title: "Change your mind", content: "Each transfer keeps the previous state. You can undo the most recent one." },
    ]}>
    <MigrationCenter backups={backups.map(file => ({ ...file, modified: day(file.modified) }))} live={liveSourceName()} check={check}
      initial={current && { job: { id: current.job.id, command: current.job.command, source: current.job.source, startedAt: current.job.startedAt }, status: current.status }} />
    {history.conflicts.length > 0 && <Panel title="Records to review" note="These records were left as they are on this site during the last update.">
      <Table label="Records to review" head={["Record", "What happened", "Decision"]}>
        {history.conflicts.map(conflict => <tr key={conflict.position}>
          <td><span className={styles.strong}>{conflict.tableName.replaceAll("_", " ")}</span><small>{conflict.recordKey.replace(/[[\]"]/g, "")}</small></td>
          <td><Badge tone="warn">{KINDS[conflict.kind] ?? conflict.kind}</Badge><small>{conflict.detail}</small></td>
          <td>{["both-changed", "different-record"].includes(conflict.kind) && !conflict.detail.startsWith("Settled") && <ActionForm action={settle} className={styles.row}>
            <input type="hidden" name="run" value={conflict.runId} /><input type="hidden" name="position" value={conflict.position} />
            <Submit small name="keep" value="ours">Keep ours</Submit><Submit small name="keep" value="theirs">Use original</Submit>
          </ActionForm>}</td>
        </tr>)}
      </Table>
    </Panel>}
    <Panel id="transfer-history" title="Past transfers">
      {history.runs.length ? <Table label="Past transfers" head={["When", "Kind", "Source", "Result", ""]}>
        {history.runs.map(run => { const report = run.report as { records?: number; added?: number; changed?: number; chosen?: boolean }; return <tr key={run.id}>
          <td>{moment(run.startedAt)}</td>
          <td>{report.chosen ? "Brought what you chose" : run.mode === "replace" ? "Copied everything" : "Brought in changes"}</td>
          <td>{run.source}</td>
          <td>{run.mode === "replace" ? `${(report.records ?? 0).toLocaleString("en-US")} records` : `${(report.added ?? 0).toLocaleString("en-US")} new, ${(report.changed ?? 0).toLocaleString("en-US")} updated`}</td>
          <td>{run.id === history.latest && <UndoTransfer run={run.id} />}</td>
        </tr>; })}
      </Table> : <Empty>No transfers yet.</Empty>}
    </Panel>
  </Page>;
}
