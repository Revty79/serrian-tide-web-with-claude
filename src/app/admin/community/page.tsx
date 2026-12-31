import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { globalChatRoomLabel } from "@/features/chat/chat-routes";
import { pageMember } from "@/platform/authority/access";
import type { Permission } from "@/platform/authority/permissions";
import { GLOBAL_CHAT, listRooms } from "@/platform/community/rooms";
import { listReports, listRestrictions, openReportCount } from "@/platform/community/service";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Empty, Facts, moment, Page, Panel, styles, Table } from "@/platform/ui/parts";
import { archiveRoom, decide, lift, moveRoom, newRoom, renameRoom, restrict, roomWriters } from "./actions";

export const metadata: Metadata = { title: "Community | Serrian Tide" };
const PAGE = "/admin/community";
const VIEWS: { view: string; label: string; needs: Permission }[] = [
  { view: "reports", label: "Reports", needs: "community.moderate" }, { view: "closed", label: "Closed reports", needs: "community.moderate" },
  { view: "paused", label: "Paused members", needs: "community.restrict" }, { view: "rooms", label: "Chat & Board", needs: "community.rooms" },
];
const href = (view: string) => view === "reports" ? PAGE : `${PAGE}?view=${view}`;
const Length = ({ optional }: { optional?: boolean }) => <label className={styles.field}>{optional ? "Pause their posting" : "How long"}<select name="pause" defaultValue={optional ? "" : "7"}>{optional && <option value="">No pause</option>}<option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="lifted">Until lifted</option></select></label>;

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const member = await pageMember("admin.enter"), allowed = VIEWS.filter(entry => member.permissions.has(entry.needs));
  if (!allowed.length) redirect("/admin");
  const asked = (await searchParams).view, view = allowed.find(entry => entry.view === asked)?.view ?? allowed[0].view;
  const waiting = member.permissions.has("community.moderate") ? await openReportCount() : 0, canPause = member.permissions.has("community.restrict");
  return <Page title="Community" eyebrow="Reports & Safety" scene="office-community" current={href(view)} tabs={allowed.map(entry => ({ label: entry.label, href: href(entry.view), count: entry.view === "reports" ? waiting : undefined }))}
    steps={[{ title: "Community", content: "Review reported messages, pause posting when someone misbehaves, and manage the chat and the board." }]}>
    {view === "reports" && <Reports staffId={member.id} canPause={canPause} />}
    {view === "closed" && <Closed />}
    {view === "paused" && <Paused staffId={member.id} />}
    {view === "rooms" && <Rooms />}
  </Page>;
}

async function Reports({ staffId, canPause }: { staffId: string; canPause: boolean }) {
  const reports = await listReports(false);
  if (!reports.length) return <Panel title="Waiting for a decision"><Empty>Nothing is waiting.</Empty></Panel>;
  return <>{reports.map(({ report, reporter, subject, earlier, versions, scope, status, sentAt }) => <Panel key={report.id} title={report.messageId ? `Message from ${subject}` : `About ${subject}`} actions={<>{earlier > 0 && <Badge tone="warn">{earlier} other {earlier === 1 ? "report" : "reports"}</Badge>}<Badge tone="violet">{report.roomName}</Badge></>}>
    <div className={styles.split}>
      <div className={styles.stack}>
        <blockquote className={styles.quote}>{report.evidence}</blockquote>
        {versions.length > 0 && <details className={styles.details}><summary>Before it was edited</summary>{versions.map((version, index) => <blockquote key={index} className={styles.quote}>{version}</blockquote>)}</details>}
        <Facts items={[["Reported by", reporter], ["Their reason", report.reason], ...(sentAt ? [["Message sent", moment(sentAt)] as [string, string]] : []), ["Reported", moment(report.createdAt)]]} />
        {status === "deleted" && <p className={styles.quiet}>The message has since been removed from the room.</p>}
        {scope === "campaign" && <p className={styles.quiet}>This is a Campaign room. Its G.O.D. can remove the message there.</p>}
      </div>
      {report.subjectId === staffId ? <p className={styles.quiet}>Someone else needs to decide a report about you.</p> : <ActionForm action={decide}><input type="hidden" name="report" value={report.id} />
        {scope === "global" && status === "active" && <label className={styles.check}><input type="checkbox" name="remove" /><span>Remove the message</span></label>}
        {canPause && <Length optional />}
        <label className={styles.field}>Note<textarea name="note" required minLength={3} maxLength={500} style={{ minHeight: "4rem" }} /><small>{canPause ? "Kept in the records. If you pause them, they see it as the reason." : "Kept in the records."}</small></label>
        <div><Submit tone="primary">Close report</Submit></div></ActionForm>}
    </div>
  </Panel>)}</>;
}
async function Closed() {
  const reports = await listReports(true);
  return <Panel title="Closed reports" note="The most recent 100.">{reports.length ? <Table label="Closed reports" head={["Closed", "About", "Message", "Reported by", "Decision"]}>{reports.map(({ report, reporter, subject, staff }) => <tr key={report.id}>
    <td style={{ whiteSpace: "nowrap" }}>{moment(report.resolvedAt)}</td><td>{subject}<small>{report.roomName}</small></td><td>{report.evidence.slice(0, 200)}{report.evidence.length > 200 && "…"}<small>{report.reason}</small></td><td>{reporter}</td><td>{report.resolution}<small>{staff ?? "Former staff"}</small></td></tr>)}</Table> : <Empty>No reports have been closed yet.</Empty>}</Panel>;
}
async function Paused({ staffId }: { staffId: string }) {
  const rows = await listRestrictions();
  return <>
    <Panel title="Pause a member" note="They can still read The Commons and talk in their Campaign rooms. To stop someone signing in, suspend the account instead."><ActionForm action={restrict} reset>
      <div className={styles.fields}><label className={styles.field}>Username<input name="username" required maxLength={100} autoComplete="off" /></label><Length /><label className={styles.field}>Reason<input name="reason" required minLength={3} maxLength={500} /><small>They will see this.</small></label></div>
      <div><Submit tone="danger">Pause posting</Submit></div></ActionForm></Panel>
    <Panel title="Pauses">{rows.length ? <Table label="Pauses" head={["Member", "Reason", "From", "Until", ""]}>{rows.map(({ restriction, member, staff, active }) => <tr key={restriction.id}><td>{member}</td><td>{restriction.reason}<small>{staff ?? "Former staff"}</small></td><td>{moment(restriction.createdAt)}</td><td>{restriction.liftedAt ? `Lifted ${moment(restriction.liftedAt)}` : restriction.expiresAt ? moment(restriction.expiresAt) : "Lifted by staff"}</td>
      <td>{!active ? <Badge>Ended</Badge> : restriction.userId === staffId ? <Badge tone="warn">Active</Badge> : <ActionForm action={lift} className={styles.row}><input type="hidden" name="id" value={restriction.id} /><Submit small>Lift</Submit></ActionForm>}</td></tr>)}</Table> : <Empty>Nobody has been paused.</Empty>}</Panel>
  </>;
}
async function Rooms() {
  const rooms = await listRooms();
  return <Panel title="Chat and board" note="Everyone with a Player or G.O.D. role can use these. Campaign chats belong to their Campaign and aren’t listed here." actions={<Link className={`${styles.button} ${styles.small}`} href="/commons">Open The Commons</Link>}><div className={styles.stack}>
    <Table label="Shared rooms" head={["Name", "Kind", { label: "Messages", right: true }, "Status", ""]}>{rooms.map((room, index) => { const shown = globalChatRoomLabel({ ...room, scope: "global" }), always = room.slug === GLOBAL_CHAT, before = rooms[index - 1]; return <tr key={room.id}><td>{shown}{room.about && <small>{room.about}</small>}</td><td>{room.board ? "Board topic" : "Chat"}</td><td data-align="right">{room.messages}</td><td>{room.archived ? <Badge>Archived</Badge> : <Badge tone="good">{always ? "Always open" : "Open"}</Badge>}{room.staffOnly && <> <Badge tone="gold">Announcements</Badge></>}</td>
      <td><div className={styles.row}><details className={styles.details}><summary>Edit</summary><ActionForm action={renameRoom}><input type="hidden" name="id" value={room.id} /><label className={styles.field}>Name<input name="name" required minLength={2} maxLength={60} defaultValue={shown} /></label><label className={styles.field}>What it’s for<input name="about" maxLength={200} defaultValue={room.about} /></label><div><Submit small>Save</Submit></div></ActionForm></details>
        {before && !room.archived && before.board === room.board && <ActionForm action={moveRoom} className={styles.row}><input type="hidden" name="id" value={room.id} /><Submit small>Move up</Submit></ActionForm>}
        {!always && <><ActionForm action={roomWriters} className={styles.row}><input type="hidden" name="id" value={room.id} /><input type="hidden" name="staffOnly" value={String(!room.staffOnly)} /><Submit small>{room.staffOnly ? "Let everyone write" : "Only staff write"}</Submit></ActionForm>
          <ActionForm action={archiveRoom} className={styles.row}><input type="hidden" name="id" value={room.id} /><input type="hidden" name="archived" value={String(!room.archived)} />{room.archived ? <Submit small>Reopen</Submit> : <Submit small confirm="Stop new messages?">Archive</Submit>}</ActionForm></>}</div></td></tr>; })}</Table>
    <ActionForm action={newRoom} className={styles.toolbar} reset><label className={styles.field}>New name<input name="name" required minLength={2} maxLength={60} placeholder="Art and Miniatures" /></label>
      <label className={styles.field}>Kind<select name="kind" defaultValue="board"><option value="board">Board topic, for posts and replies</option><option value="chat">Chat, for quick conversation</option></select></label>
      <label className={styles.field}>What it’s for<input name="about" maxLength={200} /></label><Submit tone="primary">Add</Submit></ActionForm>
  </div></Panel>;
}
