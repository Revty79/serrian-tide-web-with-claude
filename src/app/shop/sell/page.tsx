import type { Metadata } from "next";
import Link from "next/link";
import { pageMember } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { membershipOf } from "@/platform/membership/service";
import { earnings, listCategories, sellerProducts } from "@/platform/store/catalog";
import { money, price } from "@/platform/store/money";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { ProductActions } from "@/platform/ui/product-actions";
import { ProductStatusBadge } from "@/platform/ui/product-status";
import { Badge, day, Empty, Facts, Notice, Page, Panel, styles, Table } from "@/platform/ui/parts";
import { newProduct } from "../actions";

export const metadata: Metadata = { title: "Sell in the Shop | Serrian Tide" };
const KINDS = { sale: "Sale", commission: "Shop commission", refund: "Refund", "commission-return": "Commission returned", payout: "Payout", adjustment: "Correction" } as const;

export default async function SellPage() {
  const member = await pageMember();
  const [membership, products, categories, account, settings] = await Promise.all([membershipOf(member.id), sellerProducts(member, false), listCategories(), earnings(member.id), readSettings()]);
  const commission = settings["store.commissionBps"], currency = settings["store.currency"];
  return <Page title="Creator Workshop" eyebrow="Sell in the Shop" scene="shop" intro="Sell or give away what you make: Races, Creatures, Skills, Items, Worlds, artwork, and files such as adventures and workbooks. Every product is reviewed before it goes on sale."
    steps={[{ title: "Your Creator Workshop", content: "Create a product, add what customers receive, set a price and send it for review." }, { target: "sell-products", title: "Your products", content: "Edit changes one, and Delete removes one nobody has yet. Changes to a published product are reviewed as a new version, and customers receive it automatically." }]}>
    {!membership.publishing && <Notice tone="warn">Publishing needs a membership that includes selling. {products.length ? "Your existing products stay on sale. " : ""}<Link href="/profile/membership">See memberships</Link></Notice>}
    {membership.publishing && commission === null && <Notice>The Website Owner hasn’t set the Shop’s commission yet. You can publish free products now and prepare paid ones.</Notice>}
    <div className={styles.split}>
      <div className={styles.stack}>
        <Panel title="Your products" id="sell-products">{products.length ? <Table label="Your products" head={["Product", "Category", "Status", { label: "Sold", right: true }, { label: "Price", right: true }, ""]}>
          {products.map(row => <tr key={row.product.id}><td><Link href={`/shop/sell/${row.product.id}`}>{row.product.title}</Link></td><td>{row.category}</td><td><span className={styles.row}><ProductStatusBadge status={row.product.status} />{row.reviewing && row.product.status !== "in-review" && <Badge tone="warn">Update in review</Badge>}</span></td><td data-align="right">{row.sales}</td><td data-align="right">{price(row.product.priceCents, currency)}</td><td><ProductActions product={row.product} ordered={row.ordered} /></td></tr>)}
        </Table> : <Empty>You haven’t made a product yet. What you make in Worlds and The Heavens stays private until you put it in one.</Empty>}</Panel>
        {(account.entries.length > 0 || products.length > 0) && <Panel title="Earnings" note="Payouts are arranged with the Website Owner and recorded here.">
          <Facts figures items={[["Balance", money(account.balance, currency)]]} />
          {account.entries.length > 0 && <div style={{ marginTop: "1rem" }}><Table label="Earnings" head={["Date", "What happened", "Product", { label: "Amount", right: true }]}>
            {account.entries.map(({ entry, title }) => <tr key={entry.id}><td>{day(entry.createdAt)}</td><td>{KINDS[entry.kind]}{entry.note && <small>{entry.note}</small>}</td><td>{title}</td><td data-align="right">{money(entry.amountCents, entry.currency)}</td></tr>)}
          </Table></div>}
        </Panel>}
      </div>
      <div className={styles.sticky}><Panel title="New product"><ActionForm action={newProduct}>
        <label className={styles.field}>Title<input name="title" required maxLength={120} /></label>
        <label className={styles.field}>Category<select name="category" required>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <div><Submit tone="primary" disabled={!membership.publishing}>Create product</Submit></div>
        <p className={styles.quiet}>{commission === null ? "Commission: not set yet." : `The Shop keeps ${commission / 100}% of each sale.`}</p>
      </ActionForm></Panel></div>
    </div>
  </Page>;
}
