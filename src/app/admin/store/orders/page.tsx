import type { Metadata } from "next";
import Link from "next/link";
import { pageMember } from "@/platform/authority/access";
import { browseForStaff } from "@/platform/store/catalog";
import { money } from "@/platform/store/money";
import { listOrders } from "@/platform/store/orders";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { ORDER_STATUSES, OrderStatus } from "@/platform/ui/order-status";
import { Empty, moment, Pager, Panel, styles, Table } from "@/platform/ui/parts";
import { giveProduct } from "../actions";
import { StorePage } from "../store-page";

export const metadata: Metadata = { title: "Orders | Serrian Tide" };

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ search?: string; status?: string; page?: string }> }) {
  const member = await pageMember("store.orders"), query = await searchParams, status = ORDER_STATUSES.some(entry => entry.value === query.status) ? query.status! : "";
  const [found, products] = await Promise.all([listOrders({ search: query.search, status, page: Number(query.page) || 1 }), browseForStaff()]);
  return <StorePage member={member} current="/admin/store/orders">
    <Panel title="Orders"><form className={styles.toolbar}><label className={styles.field}>Search<input type="search" name="search" defaultValue={query.search} placeholder="Order number, name, username or email" /></label>
      <label className={styles.field}>Status<select name="status" defaultValue={status}><option value="">Any</option>{ORDER_STATUSES.map(entry => <option key={entry.value} value={entry.value}>{entry.label}</option>)}</select></label><button type="submit" className={styles.button}>Search</button></form>
      {found.orders.length ? <Table label="Orders" head={["Order", "Customer", "Items", "Status", "Date", { label: "Total", right: true }]}>{found.orders.map(({ order, customer, username, lines }) => <tr key={order.id}><td><Link href={`/admin/store/orders/${order.number}`}>{order.number}</Link></td><td>{customer}<small>@{username}</small></td><td>{lines.map(line => line.title).join(", ")}</td><td><OrderStatus status={order.status} /></td><td>{moment(order.createdAt)}</td><td data-align="right">{money(order.totalCents, order.currency)}</td></tr>)}</Table> : <Empty>No orders match.</Empty>}
      <Pager page={found.page} pages={found.pages} href={page => "/admin/store/orders?" + new URLSearchParams({ search: query.search ?? "", status, page: String(page) })} /></Panel>
    {products.length > 0 && <Panel title="Give someone a product" note="For contest prizes, replacements or thanks. It’s free and stays theirs."><ActionForm action={giveProduct} reset><div className={styles.fields}>
      <label className={styles.field}>Username<input name="username" required autoComplete="off" /></label><label className={styles.field}>Product<select name="product">{products.map(row => <option key={row.product.id} value={row.product.id}>{row.product.title}</option>)}</select></label><label className={styles.field}>Reason<input name="reason" required minLength={3} maxLength={500} /></label></div><div><Submit>Give product</Submit></div></ActionForm></Panel>}
  </StorePage>;
}
