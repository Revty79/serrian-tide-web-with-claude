import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pageMember } from "@/platform/authority/access";
import { paymentProvider } from "@/platform/store/provider";
import { libraryReport } from "@/platform/system/libraries";
import { systemReport } from "@/platform/system/service";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, bytes, Empty, Facts, moment, Notice, Page, Panel, styles, Table } from "@/platform/ui/parts";
import { markOfficial, startBackup } from "./actions";

export const metadata: Metadata = { title: "System | Serrian Tide" };

const span = (length: number, unit: string) => `${Math.round(length)} ${unit}${Math.round(length) === 1 ? "" : "s"}`;

export default async function SystemPage() {
  if (!(await pageMember("admin.enter")).roles.includes("admin")) redirect("/admin");
  const [report, libraries] = await Promise.all([systemReport(), libraryReport()]), behind = report.changes.applied !== report.changes.total, full = report.disk.free / report.disk.total < 0.1, provider = paymentProvider();
  const last = report.backups[0], old = !last || new Date().getTime() - Date.parse(last.createdAt) > 7 * 86_400_000;
  return <Page title="System" eyebrow="Health & Storage" scene="office-allowances" intro="The services, files and backups behind the site.">
    {behind && <Notice tone="bad">The database needs an update. On the server, run <code>./serrian update</code>, or <code>npm run db:migrate</code> without Docker.</Notice>}
    {full && <Notice tone="warn">The disk is almost full: {bytes(report.disk.free)} left.</Notice>}
    <div className={styles.columns}>
      <Panel title="Database" actions={<Badge tone={behind ? "bad" : "good"}>{behind ? "Update needed" : "Up to date"}</Badge>}><Facts items={[["Name", report.database.name], ["Size", bytes(report.database.bytes)], ["PostgreSQL", report.database.version], ["Connections", String(report.database.connections)], ["Database changes", `${report.changes.applied} of ${report.changes.total}`]]} /></Panel>
      <Panel title="Website"><Facts items={[["Running for", report.uptime < 3600 ? span(report.uptime / 60, "minute") : report.uptime < 172_800 ? span(report.uptime / 3600, "hour") : span(report.uptime / 86_400, "day")], ["Node.js", report.node], ["Payments", provider?.label ?? "Not set up"], ["Free disk space", `${bytes(report.disk.free)} of ${bytes(report.disk.total)}`]]} /></Panel>
    </div>
    <Panel id="libraries" title="Official libraries" note="The content that comes with Serrian Tide. Members see it once it is marked as official. Your own additions are never changed here." actions={<Badge tone={libraries.waiting ? "warn" : "good"}>{libraries.waiting ? "Hidden from members" : "Official"}</Badge>}><div className={styles.stack}>
      <Table label="Official libraries" head={["Library", { label: "Records", right: true }, { label: "Marked official", right: true }]}>{[...libraries.kinds, { label: "Equipment & Inventory", ...libraries.items, problems: 0 }].map(kind => <tr key={kind.label}><td>{kind.label}{kind.problems > 0 && <small>{kind.problems} missing or repeated</small>}</td><td data-align="right">{kind.total.toLocaleString("en-US")}</td><td data-align="right">{kind.official.toLocaleString("en-US")}</td></tr>)}</Table>
      {!libraries.ready && libraries.waiting > 0 ? <Notice tone="warn">Some expected records are missing or appear twice. Fix those in the libraries first.</Notice>
        : (libraries.waiting > 0 || libraries.items.official < libraries.items.total || libraries.later.length > 0) && <ActionForm action={markOfficial}>
          <div>{libraries.items.official < libraries.items.total && <label className={styles.check}><input type="checkbox" name="items" defaultChecked /><span>Include Equipment &amp; Inventory<small>The original site reviews these one at a time. You can still change any of them afterwards.</small></span></label>}
            {libraries.later.length > 0 && <label className={styles.check}><input type="checkbox" name="later" /><span>Include {libraries.later.length} Skills added after the official list<small>{libraries.later.map(entry => entry.name).join(", ")}</small></span></label>}</div>
          <div><Submit tone="primary" confirm="Members will see these right away.">Mark as official</Submit></div></ActionForm>}
    </div></Panel>
    <Panel title="Stored files"><Table label="Stored files" head={["Folder", { label: "Files", right: true }, { label: "Size", right: true }]}>{report.storage.map(entry => <tr key={entry.label}><td>{entry.label}</td><td data-align="right">{entry.files.toLocaleString("en-US")}</td><td data-align="right">{bytes(entry.bytes)}</td></tr>)}</Table></Panel>
    <Panel title="Backups" note="A backup holds the database and every uploaded file. Copy the backup folder to another disk to be safe if this one fails." actions={<ActionForm action={startBackup} className={styles.row}><Submit tone="primary">Back up now</Submit></ActionForm>}>
      <div className={styles.stack}>{old && last && <Notice tone="warn">The last backup is more than a week old.</Notice>}
        {last ? <Table label="Backups" head={["Made", "Name", { label: "Files", right: true }, { label: "Database", right: true }]}>{report.backups.map(entry => <tr key={entry.name}><td>{moment(entry.createdAt)}</td><td>{entry.name}</td><td data-align="right">{entry.files.toLocaleString("en-US")}</td><td data-align="right">{bytes(entry.bytes)}</td></tr>)}</Table> : <Empty>No backups yet.</Empty>}
        <p className={styles.quiet}>Restoring is done on the server, with <code>./serrian restore</code>, or <code>npm run backup -- restore</code> without Docker, so it can’t happen by accident here.</p></div></Panel>
  </Page>;
}
