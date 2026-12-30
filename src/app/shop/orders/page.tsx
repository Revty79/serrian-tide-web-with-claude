import type { Metadata } from "next";
import Link from "next/link";
import { pageMember } from "@/platform/authority/access";
import { price } from "@/platform/store/money";
import { listOrders } from "@/platform/store/orders";
import { OrderStatus } from "@/platform/ui/order-status";
import { day, Empty, Page, Pager, Panel, Table } from "@/platform/ui/parts";

export const metadata: Metadata = { title: "Orders | Serrian Tide" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const member = await pageMember(), found = await listOrders({ userId: member.id, page: Number((await searchParams).page) || 1 });
  return <Page title="Your Orders" eyebrow="The Shop" scene="shop" intro="Receipts, payments and refunds.">
    <Panel>{found.orders.length ? <Table label="Orders" head={["Order", "Date", "Items", "Status", { label: "Total", right: true }]}>
      {found.orders.map(({ order, lines }) => <tr key={order.id}><td><Link href={`/shop/orders/${order.number}`}>{order.number}</Link></td><td>{day(order.createdAt)}</td><td>{lines.map(line => line.title).join(", ")}</td><td><OrderStatus status={order.status} /></td><td data-align="right">{price(order.totalCents, order.currency)}</td></tr>)}
    </Table> : <Empty>You haven’t ordered anything yet. <Link href="/shop">Browse the Shop</Link></Empty>}
    <Pager page={found.page} pages={found.pages} href={page => `/shop/orders?page=${page}`} /></Panel>
  </Page>;
}
