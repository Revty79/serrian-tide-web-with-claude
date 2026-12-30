import type { ComponentProps } from "react";
import type { Member } from "@/platform/authority/access";
import { ActionForm, Submit } from "./action-form";
import { Badge, styles } from "./parts";

const roles = [["player", "Player"], ["god", "G.O.D."], ["admin", "Admin"]] as const;

/** The three roles of one account. A role this person can't change shows as a plain label. The server checks again. */
export function RoleButtons({ action, member, account }: { action: ComponentProps<typeof ActionForm>["action"]; member: Member; account: { id: string; owner: boolean; roles: readonly string[] } }) {
  return <>{roles.map(([role, label]) => {
    const held = account.roles.includes(role);
    const locked = !member.permissions.has("users.roles")
      || (role === "admin" && (!member.permissions.has("staff.manage") || (held && (account.owner || account.id === member.id))));
    if (locked) return held ? <Badge key={role} tone="violet">{label}</Badge> : null;
    return <ActionForm key={role + held} action={action} className={styles.row}>
      <input type="hidden" name="userId" value={account.id} /><input type="hidden" name="role" value={role} /><input type="hidden" name="enabled" value={String(!held)} />
      <Submit small tone={held ? "primary" : undefined} confirm={role === "admin" ? (held ? "Remove administrator access?" : "Give full administrator access?") : undefined}>{held ? `${label} ✓` : `${label} +`}</Submit>
    </ActionForm>;
  })}</>;
}
