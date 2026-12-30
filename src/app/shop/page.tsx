import type { Metadata } from "next";
import { db } from "@/db";
import { currentMember, type Transaction } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { browse, listCategories } from "@/platform/store/catalog";
import { ownsProduct } from "@/platform/store/fulfillment";
import { cartCount } from "@/platform/store/orders";
import { Empty, Notice, Page, Pager, Panel, styles } from "@/platform/ui/parts";
import { SceneGrid } from "@/platform/ui/scene-grid";
import { ProductCard, shop } from "@/platform/ui/shop-parts";
import Link from "next/link";

export const metadata: Metadata = { title: "Shop | Serrian Tide", description: "Worlds, adventures and artwork for your Serrian Tide Campaigns." };
type Query = { category?: string; search?: string; sort?: string; page?: string };

export default async function ShopPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams, member = await currentMember();
  const [categories, found, settings, inCart] = await Promise.all([
    listCategories(), browse({ ...query, page: Number(query.page) || 1 }), readSettings(), member ? cartCount(member.id) : 0,
  ]);
  const owned = member ? await ownsProduct(db as unknown as Transaction, member.id, found.rows.map(row => row.product.id)) : new Set<string>();
  const link = (changes: Query) => "/shop?" + new URLSearchParams(Object.entries({ category: query.category, search: query.search, sort: query.sort, ...changes }).filter((entry): entry is [string, string] => !!entry[1]));
  return <Page title="The Shop" eyebrow="Worlds & Adventures" scene="shop" intro="Discover Worlds, adventures and artwork for your next Campaign. Everything you buy is yours to keep."
    steps={[
      { title: "Welcome to The Shop", content: "Everything here is for your real account. In-game shops your Characters visit are part of each Campaign." },
      { target: "shop-search", title: "Find something new", content: "Search by name, or pick a category." },
      { target: "shop-list", title: "Look closer", content: "Open a product to see exactly what it includes before you buy." },
    ]}>
    {!settings["store.open"] && <Notice tone="warn">The Shop is closed for new orders right now. You can still look around and use everything you own.</Notice>}
    <Panel id="shop-search">
      <form className={styles.toolbar} style={{ marginBottom: ".7rem" }}>
        {query.category && <input type="hidden" name="category" value={query.category} />}
        <label className={styles.field}>Search<input type="search" name="search" defaultValue={query.search} placeholder="Worlds, adventures, artwork" /></label>
        <label className={styles.field}>Sort by<select name="sort" defaultValue={query.sort ?? "newest"}><option value="newest">Newest</option><option value="name">Name</option><option value="price-low">Price, low to high</option><option value="price-high">Price, high to low</option></select></label>
        <button type="submit" className={styles.button}>Search</button>
        {member && <Link className={`${styles.button} ${inCart ? styles.primary : ""}`} href="/shop/cart">Cart{inCart ? ` (${inCart})` : ""}</Link>}
      </form>
      <nav className={styles.row} aria-label="Categories" style={{ gap: ".25rem" }}>
        <Link className={styles.tab} href={link({ category: undefined })} aria-current={query.category ? undefined : "page"}>Everything</Link>
        {categories.map(category => <Link key={category.id} className={styles.tab} href={link({ category: category.id })} aria-current={query.category === category.id ? "page" : undefined}>{category.name}</Link>)}
      </nav>
    </Panel>
    <div id="shop-list">
      {found.rows.length ? <SceneGrid className={shop.grid} scenes={found.rows.map(row => row.product.id).join()}>
        {found.rows.map(row => <ProductCard key={row.product.id} row={row} currency={settings["store.currency"]} owned={owned.has(row.product.id)} />)}
      </SceneGrid> : <Panel><Empty>{query.search || query.category ? "Nothing matches. Try another category or search." : "The first products are on their way."}</Empty></Panel>}
      <Pager page={found.page} pages={found.pages} href={page => link({ page: String(page) })} />
    </div>
  </Page>;
}
