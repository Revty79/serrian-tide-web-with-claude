import type { ComponentProps } from "react";
import type { Member } from "@/platform/authority/access";
import type { Plan } from "@/platform/membership/service";
import { ActionForm, Submit } from "./action-form";
import { Badge, styles } from "./parts";

type Action = ComponentProps<typeof ActionForm>["action"];
export type AccessAccount = { id: string; owner: boolean; roles: readonly string[]; level: string; paid: string | null };

/** An account's level and whether it runs the site. What this person can't change shows as a label. The server checks again. */
export function AccessControls({ setLevel, setRole, member, account, plans }: { setLevel: Action; setRole: Action; member: Member; account: AccessAccount; plans: Plan[] }) {
  const may = member.permissions, admin = account.roles.includes("admin"), current = account.roles.length ? account.level : "none";
  const canGive = (plan: Plan) => ["player", "god"].includes(plan.id) ? may.has("users.roles") || may.has("memberships.manage") : may.has("memberships.manage") && (plan.subscribable || may.has("store.rules"));
  const now = plans.find(plan => plan.id === current), offered = plans.filter(plan => plan.active && canGive(plan) || plan.id === current);
  const fixed = account.owner || admin && account.id !== member.id && !may.has("staff.manage") || !offered.some(canGive) || now && !canGive(now);
  const adminFixed = !may.has("users.roles") || !may.has("staff.manage") || admin && (account.owner || account.id === member.id);
  return <>
    {fixed ? <Badge tone="violet">{now?.name ?? "No access"}</Badge> : <ActionForm action={setLevel} className={styles.row}><input type="hidden" name="userId" value={account.id} />
      <select key={current} name="level" aria-label="Level" defaultValue={current} style={{ width: "auto", minHeight: "2.1rem", padding: ".2rem .6rem" }}><option value="none">No access</option>{offered.map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select><Submit small>Set</Submit></ActionForm>}
    {account.paid && <Badge tone="good">Pays for {account.paid}</Badge>}
    {adminFixed ? admin && <Badge tone="gold">Admin</Badge> : <ActionForm action={setRole} className={styles.row}><input type="hidden" name="userId" value={account.id} /><input type="hidden" name="role" value="admin" /><input type="hidden" name="enabled" value={String(!admin)} />
      <Submit key={String(admin)} small tone={admin ? "primary" : undefined} confirm={admin ? "Remove administrator access?" : "Give full administrator access?"}>{admin ? "Admin ✓" : "Admin +"}</Submit></ActionForm>}
  </>;
}
