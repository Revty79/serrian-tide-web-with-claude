import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { listCategories, sellerProducts } from "@/platform/store/catalog";
import { price } from "@/platform/store/money";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { ProductActions } from "@/platform/ui/product-actions";
import { ProductStatusBadge } from "@/platform/ui/product-status";
import { Badge, day, Empty, Panel, styles, Table } from "@/platform/ui/parts";
import { newProduct } from "@/app/shop/actions";
import { editCategory } from "./actions";
import { firstSection, StorePage } from "./store-page";

export const metadata: Metadata = { title: "Shop Management | Serrian Tide" };

export default async function OfficialProductsPage() {
  const member = await pageMember("admin.enter");
  if (!member.permissions.has("store.products")) redirect(firstSection(member) ?? "/admin");
  const [products, categories, settings] = await Promise.all([sellerProducts(member, true), listCategories(true), readSettings()]);
  return <StorePage member={member} current="/admin/store"><div className={styles.split}>
    <Panel title="Official products">{products.length ? <Table label="Official products" head={["Product", "Category", "Status", "Updated", { label: "Sold", right: true }, { label: "Price", right: true }, ""]}>
      {products.map(row => <tr key={row.product.id}><td><Link href={`/shop/sell/${row.product.id}`}>{row.product.title}</Link></td><td>{row.category}</td><td><ProductStatusBadge status={row.product.status} /></td><td>{day(row.product.updatedAt)}</td><td data-align="right">{row.sales}</td><td data-align="right">{price(row.product.priceCents, settings["store.currency"])}</td><td><ProductActions product={row.product} ordered={row.ordered} official /></td></tr>)}
    </Table> : <Empty>No official products yet.</Empty>}</Panel>
    <div className={styles.stack}>
      <Panel title="New official product"><ActionForm action={newProduct}><input type="hidden" name="official" value="1" />
        <label className={styles.field}>Title<input name="title" required maxLength={120} /></label>
        <label className={styles.field}>Category<select name="category">{categories.filter(entry => entry.active).map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
        <div><Submit tone="primary">Create product</Submit></div><p className={styles.quiet}>It can include anything your own account made, and files you upload.</p></ActionForm></Panel>
      <Panel title="Categories"><ul className={styles.lines}>{categories.map(entry => <li key={entry.id}><details className={styles.details}><summary>{entry.name} {!entry.active && <Badge>Hidden</Badge>}</summary>
        <ActionForm action={editCategory}><input type="hidden" name="id" value={entry.id} /><label className={styles.field}>Name<input name="name" required maxLength={60} defaultValue={entry.name} /></label><label className={styles.check}><input type="checkbox" name="active" defaultChecked={entry.active} /><span>Show in the Shop</span></label><div><Submit small>Save</Submit></div></ActionForm></details></li>)}</ul>
        <ActionForm action={editCategory} className={styles.toolbar} reset><label className={styles.field}>New category<input name="name" required maxLength={60} /></label><Submit>Add</Submit></ActionForm></Panel>
    </div>
  </div></StorePage>;
}
