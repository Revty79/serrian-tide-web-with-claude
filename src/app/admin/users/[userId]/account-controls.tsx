import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userRole } from "@/db/authorization-schema";
import { memberProfile } from "@/db/administration-schema";
import type { Member } from "@/platform/authority/access";
import { readHistory } from "@/platform/authority/history";
import { amountOf } from "@/platform/membership/labels";
import { listPlans, membershipOf, membershipRecords, usageOf } from "@/platform/membership/service";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { EndGrant, GiveHosting, GivePlan } from "@/platform/ui/membership-forms";
import { Badge, bytes, day, Meter, moment, Panel, styles } from "@/platform/ui/parts";
import { AccessControls } from "@/platform/ui/access-controls";
import { changeStatus, setAccountLevel, setUserRole, signOutMember } from "../actions";
import { PasswordLink } from "./password-link";

export async function AccountControls({ member, userId }: { member: Member; userId: string }) {
  const memberships = member.permissions.has("memberships.manage");
  const [[profile], held, current, plans, history, records] = await Promise.all([
    db.select().from(memberProfile).where(eq(memberProfile.userId, userId)),
    db.select({ role: userRole.role }).from(userRole).where(eq(userRole.userId, userId)),
    membershipOf(userId), listPlans(),
    member.permissions.has("history.read") ? readHistory({ targetId: userId, limit: 6 }) : null,
    memberships ? Promise.all([usageOf(userId), membershipRecords(userId)]) : null,
  ]);
  const now = new Date();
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
        {member.permissions.has("users.recover") && member.id !== userId && !suspended && !current.owner && <PasswordLink userId={userId} />}
      </div>
    </Panel>
    <Panel title="Level"><div className={styles.stack}>
      <p className={styles.quiet}>Player opens The Realms. G.O.D. adds The Heavens and Worlds. Creator also sells in the Shop. Ascendant has the most room. Admin opens these pages.</p>
      <div className={styles.row}><AccessControls setLevel={setAccountLevel} setRole={setUserRole} member={member} plans={plans} account={{ id: userId, owner: current.owner, roles: held.map(entry => entry.role), level: current.plan.id, paid: current.term?.source === "subscription" ? current.plan.name : null }} /></div>
    </div></Panel>
    {history && <Panel title="Recent changes" actions={<Link href="/admin/history">All history</Link>}>
      {history.rows.length ? <ul className={styles.lines}>{history.rows.map(row => <li key={row.id}><span>{row.action.split(".")[1].replaceAll("-", " ")} {row.subject}<small className={styles.quiet} style={{ display: "block" }}>{row.reason}</small></span><span className={styles.quiet}>{moment(row.occurredAt)}</span></li>)}</ul> : <p className={styles.quiet}>No changes recorded for this account.</p>}
    </Panel>}
    {records && (([usage, records]) => <Panel title="Membership" actions={<Badge tone="gold">{current.plan.name}</Badge>}><div className={styles.stack}>
      <Meter label="Campaigns" used={usage.campaigns} limit={current.limits.campaigns} show={String} /><Meter label="Worlds" used={usage.worlds} limit={current.limits.worlds} show={String} /><Meter label="Storage" used={usage.storage} limit={current.limits.storage} show={bytes} />
      <ul className={styles.lines}>
        {records.terms.filter(({ term }) => !term.closedAt && !(term.endsAt && term.endsAt < now)).map(({ term, plan }) => <li key={term.id}><span>{plan}, {term.endsAt ? `until ${day(term.endsAt)}` : "no end"}<span className={styles.quiet} style={{ display: "block" }}>{term.reason}</span></span>{!term.subscriptionId && <EndGrant id={term.id} kind="plan" />}</li>)}
        {records.extras.filter(entry => !entry.closedAt && !(entry.endsAt && entry.endsAt < now)).map(entry => <li key={entry.id}><span>{amountOf(entry.resource, entry.amount)} extra, {entry.endsAt ? `until ${day(entry.endsAt)}` : "no end"}<span className={styles.quiet} style={{ display: "block" }}>{entry.reason}</span></span>{!entry.subscriptionId && <EndGrant id={entry.id} kind="hosting" />}</li>)}
      </ul>
      <details className={styles.details}><summary>Give a membership until a date</summary><GivePlan userId={userId} plans={plans.filter(plan => plan.id !== "player" && (plan.subscribable || member.permissions.has("store.rules")))} /></details>
      <details className={styles.details}><summary>Give extra hosting</summary><GiveHosting userId={userId} /></details>
    </div></Panel>)(records)}
  </div></div>;
}
