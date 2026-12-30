import type { Metadata } from "next";
import { pageMember } from "@/platform/authority/access";
import { creatorBalances } from "@/platform/store/catalog";
import { money } from "@/platform/store/money";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Empty, Panel, styles, Table } from "@/platform/ui/parts";
import { addPayout } from "../actions";
import { StorePage } from "../store-page";

export const metadata: Metadata = { title: "Creators | Serrian Tide" };

export default async function CreatorsPage() {
  const member = await pageMember("store.rules"), creators = await creatorBalances(), due = creators.filter(row => row.balance > 0);
  return <StorePage member={member} current="/admin/store/creators">
    <Panel title="Creator earnings" note="Every sale, commission, refund and payout is kept and never edited.">{creators.length ? <Table label="Creator earnings" head={["Creator", { label: "Sales", right: true }, { label: "Commission kept", right: true }, { label: "Paid out", right: true }, { label: "Balance", right: true }]}>{creators.map(row => <tr key={row.id}><td>{row.name}<small>@{row.username}</small></td><td data-align="right">{money(row.sales, row.currency)}</td><td data-align="right">{money(row.commission, row.currency)}</td><td data-align="right">{money(row.paid, row.currency)}</td><td data-align="right">{money(row.balance, row.currency)}</td></tr>)}</Table> : <Empty>No creator has sold anything yet.</Empty>}</Panel>
    {due.length > 0 && <Panel title="Record a payout" note="This records money you already sent another way. It doesn’t send any."><ActionForm action={addPayout} reset><div className={styles.fields}><label className={styles.field}>Creator<select name="seller">{due.map(row => <option key={row.id} value={row.id}>{row.name}, {money(row.balance, row.currency)}</option>)}</select></label><label className={styles.field}>Amount<input name="amount" inputMode="decimal" required /></label><label className={styles.field}>How it was sent<input name="note" required minLength={3} maxLength={300} /></label></div><div><Submit>Record payout</Submit></div></ActionForm></Panel>}
  </StorePage>;
}
