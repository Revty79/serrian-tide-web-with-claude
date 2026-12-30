import Link from "next/link";
import { pageMember } from "@/platform/authority/access";
import { findAccounts } from "@/platform/authority/accounts";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, day, Empty, Notice, Page, Pager, Panel, styles, Table } from "@/platform/ui/parts";
import { setUserRole } from "./actions";

const roles = [["player", "Player"], ["god", "G.O.D."], ["admin", "Admin"]] as const;
type Query = { deleted?: string; search?: string; role?: string; status?: string; page?: string };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Query> }) {
  const member = await pageMember("users.read"), query = await searchParams;
  const found = await findAccounts({ search: query.search, role: query.role, status: query.status, page: Number(query.page) || 1 });
  const link = (page: number) => "/admin/users?" + new URLSearchParams(Object.entries({ search: query.search, role: query.role, status: query.status, page: String(page) }).filter((entry): entry is [string, string] => !!entry[1]));
  const canChange = member.permissions.has("users.roles"), canChooseAdmins = member.permissions.has("staff.manage");
  return <Page title="User Management" eyebrow="Accounts" scene="office-users" intro="Find an account, then give or remove access. Open an account for its status, membership and content.">
    {query.deleted === "1" && <Notice tone="good"><p role="status">The User account was permanently deleted.</p></Notice>}
    <Panel>
      <form className={styles.toolbar}>
        <label className={styles.field}>Search<input name="search" type="search" defaultValue={query.search} placeholder="Name, username or email" /></label>
        <label className={styles.field}>Access<select name="role" defaultValue={query.role ?? ""}><option value="">Everyone</option><option value="player">Player</option><option value="god">G.O.D.</option><option value="admin">Admin</option><option value="staff">Staff</option></select></label>
        <label className={styles.field}>Status<select name="status" defaultValue={query.status ?? ""}><option value="">Any</option><option value="suspended">Suspended</option></select></label>
        <button className={styles.button}>Search</button>
      </form>
      {found.people.length ? <Table label="Accounts" head={["Account", "Access", "Status", "Joined", "Last sign-in", ""]}>
        {found.people.map(account => <tr key={account.id}>
          <td><span className={styles.strong}>{account.name}</span> {account.id === member.id && <Badge tone="gold">You</Badge>} {account.owner && <Badge tone="violet">Website Owner</Badge>}
            <small>@{account.displayUsername ?? account.username ?? "no username"} · {account.email}</small></td>
          <td><div className={styles.row}>{roles.map(([role, label]) => {
            const held = account.roles.includes(role);
            const locked = !canChange || (role === "admin" && (!canChooseAdmins || (held && (account.owner || account.id === member.id))));
            if (locked) return held ? <Badge key={role} tone="violet">{label}</Badge> : null;
            return <ActionForm key={role + held} action={setUserRole} className={styles.row}>
              <input type="hidden" name="userId" value={account.id} /><input type="hidden" name="role" value={role} /><input type="hidden" name="enabled" value={String(!held)} />
              <Submit small tone={held ? "primary" : undefined} confirm={role === "admin" ? (held ? "Remove administrator access?" : "Give full administrator access?") : undefined}>{held ? `${label} ✓` : `${label} +`}</Submit>
            </ActionForm>;
          })}{account.staff.map(name => <Badge key={name} tone="gold">{name}</Badge>)}</div></td>
          <td>{account.status === "active" ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Suspended</Badge>}</td>
          <td>{day(account.createdAt)}</td><td>{day(account.lastSignInAt)}</td>
          <td><Link className={`${styles.button} ${styles.small}`} href={`/admin/users/${encodeURIComponent(account.id)}`}>View Account</Link></td>
        </tr>)}
      </Table> : <Empty>No accounts match this search.</Empty>}
      <p className={styles.quiet} style={{ marginTop: ".7rem" }}>{found.total.toLocaleString("en-US")} {found.total === 1 ? "account" : "accounts"}</p>
      <Pager page={found.page} pages={found.pages} href={link} />
    </Panel>
  </Page>;
}
