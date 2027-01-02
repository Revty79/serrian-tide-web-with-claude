import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pageMember } from "@/platform/authority/access";
import { sendsEmail } from "@/platform/email";
import { paymentProvider } from "@/platform/store/provider";
import { armorLayers } from "@/platform/system/armor-layers";
import { dodgeSkills } from "@/platform/system/dodge-skills";
import { libraryReport } from "@/platform/system/libraries";
import { systemReport } from "@/platform/system/service";
import { spellAmounts, spellBonuses, spellGrowthReport, spellSidesReport } from "@/platform/system/spell-amounts";
import { waitingVenoms } from "@/platform/system/venoms";
import { weaponSheet, weaponSheetSize } from "@/platform/system/weapon-sheet";
import { ActionForm, KeepSaid, Submit } from "@/platform/ui/action-form";
import { Badge, bytes, Empty, Facts, moment, Notice, Page, Panel, styles, Table } from "@/platform/ui/parts";
import { startBackup, testEmail } from "./actions";
import { ArmorLayers } from "./armor-layers";
import { DodgeSkills } from "./dodge-skills";
import { OfficialRecords } from "./official-records";
import { SpellAmounts, SpellBonuses, SpellGrowth, SpellSides } from "./spell-amounts";
import { Venoms } from "./venoms";
import { WeaponSheet } from "./weapon-sheet";

export const metadata: Metadata = { title: "System | Serrian Tide" };

const span = (length: number, unit: string) => `${Math.round(length)} ${unit}${Math.round(length) === 1 ? "" : "s"}`;

export default async function SystemPage() {
  if (!(await pageMember("admin.enter")).roles.includes("admin")) redirect("/admin");
  const [report, libraries, spells, bonuses, sides, growth, armor, dodge, venoms, weapons] = await Promise.all([systemReport(), libraryReport(), spellAmounts(), spellBonuses(), spellSidesReport(), spellGrowthReport(), armorLayers(), dodgeSkills(), waitingVenoms(), weaponSheet()]), behind = report.changes.applied !== report.changes.total, full = report.disk.free / report.disk.total < 0.1, provider = paymentProvider(), waiting = libraries.filter(library => library.waiting.length);
  const last = report.backups[0], old = !last || new Date().getTime() - Date.parse(last.createdAt) > 7 * 86_400_000;
  return <Page title="System" eyebrow="Health & Storage" scene="office-allowances" intro="The services, files and backups behind the site.">
    {behind && <Notice tone="bad">The database needs an update. On the server, run <code>./serrian update</code>, or <code>npm run db:migrate</code> without Docker.</Notice>}
    {full && <Notice tone="warn">The disk is almost full: {bytes(report.disk.free)} left.</Notice>}
    <div className={styles.columns}>
      <Panel title="Database" actions={<Badge tone={behind ? "bad" : "good"}>{behind ? "Update needed" : "Up to date"}</Badge>}><Facts items={[["Name", report.database.name], ["Size", bytes(report.database.bytes)], ["PostgreSQL", report.database.version], ["Connections", String(report.database.connections)], ["Database changes", `${report.changes.applied} of ${report.changes.total}`]]} /></Panel>
      <Panel title="Website" actions={sendsEmail() && <ActionForm action={testEmail} className={styles.row}><Submit small>Send me a test email</Submit></ActionForm>}><Facts items={[["Running for", report.uptime < 3600 ? span(report.uptime / 60, "minute") : report.uptime < 172_800 ? span(report.uptime / 3600, "hour") : span(report.uptime / 86_400, "day")], ["Node.js", report.node], ["Payments", provider?.label ?? "Not set up"], ["Email", sendsEmail() ? "Through Resend" : "Not set up"], ["Free disk space", `${bytes(report.disk.free)} of ${bytes(report.disk.total)}`]]} /></Panel>
    </div>
    <Panel id="libraries" title="Official libraries" note="Members see a library record once it is official. These are the site’s own records. What members made for themselves is never listed or changed here." actions={<Badge tone={waiting.length ? "warn" : "good"}>{waiting.length ? "Some not official" : "All official"}</Badge>}><div className={styles.stack}>
      <Table label="Official libraries" head={["Library", { label: "Official", right: true }, { label: "Not official yet", right: true }]}>{libraries.map(library => <tr key={library.id}><td>{library.label}</td><td data-align="right">{library.official.toLocaleString("en-US")}</td><td data-align="right">{library.waiting.length.toLocaleString("en-US")}</td></tr>)}</Table>
      <OfficialRecords areas={waiting.map(({ id, label, waiting }) => ({ id, label, records: waiting.map(record => ({ key: String(record.id), name: record.name, detail: record.detail })) }))} />
    </div></Panel>
    <KeepSaid><SpellAmounts spells={spells} /></KeepSaid>
    <KeepSaid><SpellSides spells={sides} ready={!spells.some(({ state }) => state === "waiting")} /></KeepSaid>
    <KeepSaid><SpellGrowth spells={growth} ready={![...spells, ...sides].some(({ state }) => state === "waiting")} /></KeepSaid>
    <KeepSaid><SpellBonuses spells={bonuses} ready={![...spells, ...sides, ...growth].some(({ state }) => state === "waiting")} /></KeepSaid>
    <KeepSaid><Venoms waiting={venoms} /></KeepSaid>
    <KeepSaid><WeaponSheet weapons={weapons} listed={weaponSheetSize} /></KeepSaid>
    <ArmorLayers armor={armor} />
    <DodgeSkills skills={dodge} />
    <Panel title="Stored files"><Table label="Stored files" head={["Folder", { label: "Files", right: true }, { label: "Size", right: true }]}>{report.storage.map(entry => <tr key={entry.label}><td>{entry.label}</td><td data-align="right">{entry.files.toLocaleString("en-US")}</td><td data-align="right">{bytes(entry.bytes)}</td></tr>)}</Table></Panel>
    <Panel title="Backups" note="A backup holds the database and every uploaded file. Copy the backup folder to another disk to be safe if this one fails." actions={<ActionForm action={startBackup} className={styles.row}><Submit tone="primary">Back up now</Submit></ActionForm>}>
      <div className={styles.stack}>{old && last && <Notice tone="warn">The last backup is more than a week old.</Notice>}
        {last ? <Table label="Backups" head={["Made", "Name", { label: "Files", right: true }, { label: "Database", right: true }]}>{report.backups.map(entry => <tr key={entry.name}><td>{moment(entry.createdAt)}</td><td>{entry.name}</td><td data-align="right">{entry.files.toLocaleString("en-US")}</td><td data-align="right">{bytes(entry.bytes)}</td></tr>)}</Table> : <Empty>No backups yet.</Empty>}
        <p className={styles.quiet}>Restoring is done on the server, with <code>./serrian restore</code>, or <code>node tools/backup.mjs restore</code> without Docker, so it can’t happen by accident here.</p></div></Panel>
  </Page>;
}
