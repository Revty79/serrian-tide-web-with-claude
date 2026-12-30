import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { money, price } from "@/platform/store/money";
import { readOrder } from "@/platform/store/orders";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { OrderStatus } from "@/platform/ui/order-status";
import { Badge, day, moment, Notice, Page, Panel, styles } from "@/platform/ui/parts";
import { shop } from "@/platform/ui/shop-parts";
import { askRefund } from "../../actions";

export const metadata: Metadata = { title: "Order | Serrian Tide" };

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const member = await pageMember(), number = Number((await params).number);
  const found = Number.isSafeInteger(number) ? await readOrder({ number }) : null;
  if (!found || found.order.userId !== member.id) notFound();
  const { order, lines, refunds } = found, days = (await readSettings())["store.refundWindowDays"];
  const paid = ["paid", "partially-refunded"].includes(order.status), open = days === null || !order.paidAt || order.paidAt.getTime() + days * 86_400_000 > new Date().getTime();
  return <Page narrow title={`Order ${order.number}`} eyebrow="Receipt" scene="shop" intro={moment(order.createdAt)}>
    {order.status === "paid" && order.kind === "products" && <Notice tone="good">Thank you. Everything is in your <Link href="/shop/library">Library</Link>.</Notice>}
    {order.status === "failed" && <Notice tone="bad">The payment didn’t go through and you weren’t charged. Your cart is still there. <Link href="/shop/cart">Try again</Link></Notice>}
    {order.status === "pending" && order.providerReference && <Notice tone="warn">This order is waiting for payment. <Link href={`/shop/pay/${order.id}`}>Finish paying</Link></Notice>}
    <Panel title="Items" actions={<OrderStatus status={order.status} />}>
      <ul className={styles.lines}>{lines.map(({ line, slug }) => { const requests = refunds.filter(entry => entry.lineId === line.id); return <li key={line.id}>
        <span>{slug ? <Link href={`/shop/${slug}`}>{line.title}</Link> : line.title}{line.discountCents > 0 && <span className={styles.quiet} style={{ display: "block" }}>{money(line.discountCents, order.currency)} off</span>}</span>
        <span className={shop.price}>{price(line.totalCents, order.currency)}</span>
        {requests.map(entry => <span key={entry.id} style={{ flexBasis: "100%" }} className={styles.quiet}><Badge tone={entry.status === "completed" ? "good" : entry.status === "declined" ? "bad" : "warn"}>{entry.status === "completed" ? `Refunded ${money(entry.amountCents, order.currency)}` : entry.status === "declined" ? "Refund declined" : "Refund requested"}</Badge> {day(entry.decidedAt ?? entry.createdAt)} {entry.decisionNote}</span>)}
        {paid && open && line.totalCents > line.refundedCents && !requests.some(entry => entry.status === "requested") && <details className={styles.details} style={{ flexBasis: "100%" }}><summary>Ask for a refund</summary><ActionForm action={askRefund}>
          <input type="hidden" name="line" value={line.id} /><label className={styles.field}>What went wrong?<textarea name="reason" required minLength={3} maxLength={500} /></label><div><Submit>Send request</Submit></div></ActionForm></details>}
      </li>; })}</ul>
      <div style={{ marginTop: "1rem" }}>
        <div className={shop.total}><span>Subtotal</span><span>{money(order.subtotalCents, order.currency)}</span></div>
        {order.discountCents > 0 && <div className={shop.total}><span>{found.promotion ?? "Discount"}</span><span>−{money(order.discountCents, order.currency)}</span></div>}
        {order.refundedCents > 0 && <div className={shop.total}><span>Refunded</span><span>−{money(order.refundedCents, order.currency)}</span></div>}
        <div className={shop.total}><span>Total</span><span>{money(order.totalCents - order.refundedCents, order.currency)}</span></div>
      </div>
    </Panel>
    <p><Link href="/shop/orders">← All orders</Link></p>
  </Page>;
}
