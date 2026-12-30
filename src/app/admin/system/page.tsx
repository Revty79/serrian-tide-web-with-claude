import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pageMember } from "@/platform/authority/access";
import { paymentProvider } from "@/platform/store/provider";
import { systemReport } from "@/platform/system/service";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, bytes, Empty, Facts, moment, Notice, Page, Panel, styles, Table } from "@/platform/ui/parts";
import { startBackup } from "./actions";

export const metadata: Metadata = { title: "System | Serrian Tide" };

export default async function SystemPage() {
  if (!(await pageMember("admin.enter")).roles.includes("admin")) redirect("/admin");
  const report = await systemReport(), behind = report.tracks.some(track => track.applied !== track.total), full = report.disk.free / report.disk.total < 0.1, provider = paymentProvider();
  const last = report.backups[0], old = !last || new Date().getTime() - Date.parse(last.createdAt) > 7 * 86_400_000;
  return <Page title="System" eyebrow="Health & Storage" scene="office-allowances" intro="The services, files and backups behind the site.">
    {behind && <Notice tone="bad">The database needs an update. Run <code>npm run migrate</code> on the server.</Notice>}
    {full && <Notice tone="warn">The disk is almost full: {bytes(report.disk.free)} left.</Notice>}
    <div className={styles.columns}>
      <Panel title="Database" actions={<Badge tone={behind ? "bad" : "good"}>{behind ? "Update needed" : "Up to date"}</Badge>}><Facts items={[["Name", report.database.name], ["Size", bytes(report.database.bytes)], ["PostgreSQL", report.database.version], ["Connections", String(report.database.connections)], ...report.tracks.map(track => [`${track.name} migrations`, `${track.applied} of ${track.total}`] as [string, string])]} /></Panel>
      <Panel title="Website"><Facts items={[["Running for", report.uptime < 3600 ? `${Math.round(report.uptime / 60)} minutes` : report.uptime < 172_800 ? `${Math.round(report.uptime / 3600)} hours` : `${Math.round(report.uptime / 86_400)} days`], ["Node.js", report.node], ["Payments", provider?.label ?? "Not set up"], ["Free disk space", `${bytes(report.disk.free)} of ${bytes(report.disk.total)}`]]} /></Panel>
    </div>
    <Panel title="Stored files"><Table label="Stored files" head={["Folder", { label: "Files", right: true }, { label: "Size", right: true }]}>{report.storage.map(entry => <tr key={entry.label}><td>{entry.label}</td><td data-align="right">{entry.files.toLocaleString("en-US")}</td><td data-align="right">{bytes(entry.bytes)}</td></tr>)}</Table></Panel>
    <Panel title="Backups" note="A backup holds the database and every uploaded file. Copy the backup folder to another disk to be safe if this one fails." actions={<ActionForm action={startBackup} className={styles.row}><Submit tone="primary">Back up now</Submit></ActionForm>}>
      <div className={styles.stack}>{old && last && <Notice tone="warn">The last backup is more than a week old.</Notice>}
        {last ? <Table label="Backups" head={["Made", "Name", { label: "Files", right: true }, { label: "Database", right: true }]}>{report.backups.map(entry => <tr key={entry.name}><td>{moment(entry.createdAt)}</td><td>{entry.name}</td><td data-align="right">{entry.files.toLocaleString("en-US")}</td><td data-align="right">{bytes(entry.bytes)}</td></tr>)}</Table> : <Empty>No backups yet.</Empty>}
        <p className={styles.quiet}>Restoring is done on the server, with <code>npm run backup -- restore</code>, so it can’t happen by accident here.</p></div></Panel>
  </Page>;
}
