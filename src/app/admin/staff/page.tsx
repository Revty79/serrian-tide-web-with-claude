import type { Metadata } from "next";
import { pageMember } from "@/platform/authority/access";
import { listStaffRoles, ownerState } from "@/platform/authority/accounts";
import { PERMISSIONS } from "@/platform/authority/permissions";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, Empty, Page, Panel, styles } from "@/platform/ui/parts";
import { assignRole, handOver, saveRole } from "./actions";

export const metadata: Metadata = { title: "Staff Roles | Serrian Tide" };
type Role = Awaited<ReturnType<typeof listStaffRoles>>[number];

function RoleFields({ role }: { role?: Role }) {
  const groups = Object.entries(PERMISSIONS).filter(([name]) => name !== "admin.enter").reduce<Record<string, [string, (typeof PERMISSIONS)[keyof typeof PERMISSIONS]][]>>((all, entry) => { (all[entry[1].group] ??= []).push(entry); return all; }, {});
  return <>
    {role && <input type="hidden" name="id" value={role.id} />}
    <div className={styles.fields}>
      <label className={styles.field}>Name<input name="name" required maxLength={48} defaultValue={role?.name} /></label>
      <label className={styles.field}>What this role is for<input name="description" maxLength={300} defaultValue={role?.description} /></label>
    </div>
    <div className={styles.columns}>{Object.entries(groups).map(([group, entries]) => <fieldset key={group} style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className={styles.strong}>{group}</legend>
      {entries.map(([name, detail]) => <label key={name} className={styles.check}><input type="checkbox" name="permission" value={name} defaultChecked={role?.permissions.includes(name)} /><span>{detail.label}<small>{detail.detail}</small></span></label>)}
    </fieldset>)}</div>
  </>;
}

export default async function StaffPage() {
  await pageMember("staff.manage");
  const [roles, { owner, administrators }] = await Promise.all([listStaffRoles(), ownerState()]);
  return <Page title="Staff Roles" eyebrow="Permissions" scene="office-roles" intro="Give people only the access their work needs. A staff role never includes ownership, data transfers or Shop rules.">
    <div className={styles.split}>
      <div className={styles.stack}>
        {roles.map(role => <Panel key={role.id} title={<>{role.name} {role.retired && <Badge>Retired</Badge>}</>} note={role.description}>
          <div className={styles.stack}>
            <div className={styles.row}>{role.permissions.filter(name => name !== "admin.enter").map(name => <Badge key={name} tone="violet">{PERMISSIONS[name as keyof typeof PERMISSIONS]?.label ?? name}</Badge>)}</div>
            {role.members.length ? <ul className={styles.lines}>{role.members.map(person => <li key={person.userId}>
              <span>{person.name} <span className={styles.quiet}>@{person.username}</span></span>
              <ActionForm action={assignRole} className={styles.row}><input type="hidden" name="username" value={person.username ?? ""} /><input type="hidden" name="role" value={role.id} /><input type="hidden" name="enabled" value="false" /><Submit small confirm="Remove from this role?">Remove</Submit></ActionForm>
            </li>)}</ul> : <p className={styles.quiet}>Nobody has this role yet.</p>}
            {!role.retired && <ActionForm action={assignRole} className={styles.toolbar} reset>
              <label className={styles.field}>Add a person by username<input name="username" required autoComplete="off" /></label><input type="hidden" name="role" value={role.id} /><Submit>Add</Submit>
            </ActionForm>}
            <details className={styles.details}><summary>Edit role</summary><ActionForm action={saveRole}>
              <RoleFields role={role} /><label className={styles.check}><input type="checkbox" name="retired" defaultChecked={role.retired} /><span>Retire this role<small>People keep it on record, but it no longer gives access.</small></span></label>
              <div><Submit tone="primary">Save role</Submit></div>
            </ActionForm></details>
          </div>
        </Panel>)}
        {!roles.length && <Panel><Empty>No staff roles yet.</Empty></Panel>}
        <Panel title="Create a staff role"><ActionForm action={saveRole} reset><RoleFields /><div><Submit tone="primary">Create role</Submit></div></ActionForm></Panel>
      </div>
      <div className={`${styles.stack} ${styles.sticky}`}>
        <Panel title="Website Owner">
          {owner ? <div className={styles.stack}>
            <p><span className={styles.strong}>{owner.name}</span> <span className={styles.quiet}>@{owner.username}</span></p>
            <details className={styles.details}><summary>Hand over ownership</summary><ActionForm action={handOver}>
              <label className={styles.field}>New Owner’s username<input name="username" required autoComplete="off" /><small>They must already be an administrator.</small></label>
              <label className={styles.field}>Type TRANSFER OWNERSHIP<input name="confirm" required autoComplete="off" /></label>
              <div><Submit tone="danger">Hand over</Submit></div>
            </ActionForm></details>
          </div> : <p className={styles.quiet}>Nobody owns this site yet. A sole administrator can claim it on the Admin Dashboard.</p>}
        </Panel>
        <Panel title="Administrators" note="Administrators can do everything a staff role can. Change this in User Management.">
          <ul className={styles.lines}>{administrators.map(person => <li key={person.id}><span>{person.name} <span className={styles.quiet}>@{person.username}</span></span></li>)}</ul>
        </Panel>
      </div>
    </div>
  </Page>;
}
