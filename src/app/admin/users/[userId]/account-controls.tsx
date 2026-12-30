import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { memberProfile } from "@/db/platform/authority";
import type { Member } from "@/platform/authority/access";
import { readHistory } from "@/platform/authority/history";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, moment, Panel, styles } from "@/platform/ui/parts";
import { changeStatus, signOutMember } from "../actions";

export async function AccountControls({ member, userId }: { member: Member; userId: string }) {
  const [[profile], history] = await Promise.all([
    db.select().from(memberProfile).where(eq(memberProfile.userId, userId)),
    member.permissions.has("history.read") ? readHistory({ targetId: userId, limit: 6 }) : null,
  ]);
  const suspended = !!profile && profile.status !== "active";
  return <div className={styles.page} style={{ padding: "2rem 0 0", maxWidth: "none" }}><div className={styles.columns}>
    <Panel title="Sign-in" actions={suspended ? <Badge tone="bad">Suspended</Badge> : <Badge tone="good">Active</Badge>}>
      <div className={styles.stack}>
        <p className={styles.quiet}>{suspended ? profile.statusReason : `Last signed in: ${moment(profile?.lastSignInAt ?? null)}`}</p>
        {member.permissions.has("users.status") && member.id !== userId && <>
          <ActionForm action={changeStatus} key={String(suspended)} reset>
            <input type="hidden" name="userId" value={userId} /><input type="hidden" name="status" value={suspended ? "active" : "suspended"} />
            <label className={styles.field}>Reason<input name="reason" required minLength={3} maxLength={500} autoComplete="off" /></label>
            <div>{suspended ? <Submit>Restore account</Submit> : <Submit tone="danger" confirm="They will be signed out everywhere.">Suspend account</Submit>}</div>
          </ActionForm>
          {!suspended && <ActionForm action={signOutMember} className={styles.row}><input type="hidden" name="userId" value={userId} /><Submit small>Sign out on every device</Submit></ActionForm>}
        </>}
      </div>
    </Panel>
    {history && <Panel title="Recent changes" actions={<Link href="/admin/history">All history</Link>}>
      {history.rows.length ? <ul className={styles.lines}>{history.rows.map(row => <li key={row.id}><span>{row.action.split(".")[1].replaceAll("-", " ")} {row.subject}<small className={styles.quiet} style={{ display: "block" }}>{row.reason}</small></span><span className={styles.quiet}>{moment(row.occurredAt)}</span></li>)}</ul> : <p className={styles.quiet}>No changes recorded for this account.</p>}
    </Panel>}
  </div></div>;
}
