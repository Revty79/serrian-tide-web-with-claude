import type { Plan } from "@/platform/membership/service";
import { endHosting, endPlan, giveHosting, givePlan } from "@/app/admin/memberships/actions";
import { ActionForm, Submit } from "./action-form";
import { styles } from "./parts";

const Who = ({ userId }: { userId?: string }) => userId ? <input type="hidden" name="userId" value={userId} /> : <label className={styles.field}>Username<input name="username" required autoComplete="off" /></label>;
const Why = () => <label className={styles.field}>Reason<input name="reason" required minLength={3} maxLength={500} autoComplete="off" /></label>;
const Until = () => <label className={styles.field}>Last day<input name="until" type="date" /><small>Leave empty for no end.</small></label>;

/** Plans the staff member may give. The server checks the same rule again. */
export const GivePlan = ({ plans, userId }: { plans: Plan[]; userId?: string }) => <ActionForm action={givePlan} reset><div className={styles.fields}><Who userId={userId} />
  <label className={styles.field}>Membership<select name="plan">{plans.map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label><Until /><Why /></div><div><Submit tone="primary">Give membership</Submit></div></ActionForm>;
export const GiveHosting = ({ userId }: { userId?: string }) => <ActionForm action={giveHosting} reset><div className={styles.fields}><Who userId={userId} />
  <label className={styles.field}>Add<select name="resource"><option value="campaigns">Campaigns</option><option value="worlds">Worlds</option><option value="storage">Storage, in GB</option></select></label><label className={styles.field}>How much<input name="amount" inputMode="decimal" required /></label><Until /><Why /></div><div><Submit>Add hosting</Submit></div></ActionForm>;
export const EndGrant = ({ id, kind }: { id: string; kind: "plan" | "hosting" }) => <details className={styles.details}><summary>End</summary><ActionForm action={kind === "plan" ? endPlan : endHosting}><input type="hidden" name="id" value={id} /><Why /><div><Submit small tone="danger">End now</Submit></div></ActionForm></details>;
