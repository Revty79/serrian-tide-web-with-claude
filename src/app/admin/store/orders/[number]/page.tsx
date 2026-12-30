import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMember } from "@/platform/authority/access";
import { money, price } from "@/platform/store/money";
import { readOrder } from "@/platform/store/orders";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { OrderStatus } from "@/platform/ui/order-status";
import { Badge, Empty, Facts, moment, Panel, styles, Table } from "@/platform/ui/parts";
import { beginRefund } from "../../actions";
import { StorePage } from "../../store-page";

export const metadata: Metadata = { title: "Order | Serrian Tide" };

export default async function AdminOrderPage({ params }: { params: Promise<{ number: string }> }) {
  const member = await pageMember("store.orders"), number = Number((await params).number), found = Number.isSafeInteger(number) ? await readOrder({ number }) : null;
  if (!found) notFound();
  const { order, lines, refunds, events } = found, refundable = member.permissions.has("store.refund") && ["paid", "partially-refunded"].includes(order.status);
  return <StorePage member={member} current="/admin/store/orders">
    <Panel title={`Order ${order.number}`} actions={<OrderStatus status={order.status} />}><Facts items={[["Customer", <Link key="who" href={`/admin/users?search=${found.username}`}>{found.customer}</Link>], ["Email", found.email], ["Placed", moment(order.createdAt)], ["Paid", moment(order.paidAt)], ["Payment", order.provider === "free" ? "Free order" : order.provider], ["Payment reference", order.providerReference ?? "—"], ["Promotion", found.promotion ?? "—"]]} /></Panel>
    <Panel title="Items"><Table label="Items" head={["Item", { label: "Price", right: true }, { label: "Discount", right: true }, { label: "Paid", right: true }, { label: "Refunded", right: true }, { label: "Commission", right: true }, ""]}>{lines.map(({ line }) => <tr key={line.id}><td>{line.title}</td><td data-align="right">{price(line.priceCents, order.currency)}</td><td data-align="right">{money(line.discountCents, order.currency)}</td><td data-align="right">{money(line.totalCents, order.currency)}</td><td data-align="right">{money(line.refundedCents, order.currency)}</td><td data-align="right">{line.commissionBps === null ? "—" : `${line.commissionBps / 100}%`}</td>
      <td>{refundable && line.totalCents > line.refundedCents && !refunds.some(entry => entry.lineId === line.id && entry.status === "requested") && <details className={styles.details}><summary>Refund</summary><ActionForm action={beginRefund}><input type="hidden" name="line" value={line.id} /><label className={styles.field}>Reason<input name="reason" required minLength={3} maxLength={500} /></label><div><Submit small>Open refund</Submit></div></ActionForm></details>}</td></tr>)}</Table></Panel>
    {refunds.length > 0 && <Panel title="Refunds"><Table label="Refunds" head={["Asked", "Reason", "Decision", "Access", { label: "Amount", right: true }]}>{refunds.map(entry => <tr key={entry.id}><td>{moment(entry.createdAt)}</td><td>{entry.reason}</td><td>{entry.status === "requested" ? <Badge tone="warn">Waiting</Badge> : entry.status === "completed" ? <Badge tone="good">Refunded</Badge> : <Badge tone="bad">Declined</Badge>}{entry.decisionNote && <small>{entry.decisionNote}</small>}</td><td>{entry.accessRemoved === null ? "—" : entry.accessRemoved ? "Removed" : "Kept"}</td><td data-align="right">{money(entry.amountCents, order.currency)}</td></tr>)}</Table></Panel>}
    <Panel title="Payment messages">{events.length ? <Table label="Payment messages" head={["Received", "Message", "Result", "ID"]}>{events.map(event => <tr key={event.eventId}><td>{moment(event.receivedAt)}</td><td>{event.type}</td><td>{event.outcome}</td><td>{event.eventId}</td></tr>)}</Table> : <Empty>No messages from the payment company.</Empty>}</Panel>
  </StorePage>;
}
