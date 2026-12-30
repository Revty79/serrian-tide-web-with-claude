import type { Metadata } from "next";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { openRefunds } from "@/platform/store/catalog";
import { money } from "@/platform/store/money";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Empty, Facts, moment, Panel, styles } from "@/platform/ui/parts";
import { settleRefund } from "../actions";
import { StorePage } from "../store-page";

export const metadata: Metadata = { title: "Refunds | Serrian Tide" };

export default async function RefundsPage() {
  const member = await pageMember("store.refund"), [requests, settings] = await Promise.all([openRefunds(), readSettings()]), rule = settings["store.refundRemovesAccess"];
  return <StorePage member={member} current="/admin/store/refunds">
    {!requests.length && <Panel><Empty>No refunds are waiting.</Empty></Panel>}
    {requests.map(({ refund, line, order, customer }) => { const left = line.totalCents - line.refundedCents; return <Panel key={refund.id} title={line.title}><div className={styles.split}>
      <div className={styles.stack}><Facts items={[["Customer", customer], ["Order", String(order.number)], ["Paid", money(line.totalCents, order.currency)], ["Can be refunded", money(left, order.currency)], ["Asked", moment(refund.createdAt)]]} /><p><span className={styles.quiet}>Reason</span><br />{refund.reason}</p></div>
      <div className={styles.stack}>
        <ActionForm action={settleRefund}><input type="hidden" name="id" value={refund.id} /><input type="hidden" name="decision" value="approve" />
          <label className={styles.field}>Amount<input name="amount" inputMode="decimal" required defaultValue={(left / 100).toFixed(2)} /></label>
          {rule === null ? <label className={styles.field}>Access<select name="access" required defaultValue=""><option value="" disabled>Choose…</option><option value="remove">Remove it from their Library</option><option value="keep">Let them keep it</option></select><small>Campaign work they already made always stays.</small></label>
            : <><input type="hidden" name="access" value={rule ? "remove" : "keep"} /><p className={styles.quiet}>{rule ? "This removes it from their Library." : "They keep access."} Set in Shop rules.</p></>}
          <label className={styles.field}>Note to the customer<input name="note" required minLength={3} maxLength={500} /></label><div><Submit tone="primary">Refund</Submit></div></ActionForm>
        <details className={styles.details}><summary>Decline instead</summary><ActionForm action={settleRefund}><input type="hidden" name="id" value={refund.id} /><input type="hidden" name="decision" value="decline" /><label className={styles.field}>Note to the customer<input name="note" required minLength={3} maxLength={500} /></label><div><Submit tone="danger">Decline</Submit></div></ActionForm></details>
      </div></div></Panel>; })}
  </StorePage>;
}
