import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { currentMember, type Transaction } from "@/platform/authority/access";
import { readSettings } from "@/platform/authority/settings";
import { alsoIncluded, describeContents, readProduct } from "@/platform/store/catalog";
import { ownsProduct } from "@/platform/store/fulfillment";
import { price } from "@/platform/store/money";
import { paymentProvider } from "@/platform/store/provider";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Badge, bytes, day, Facts, Notice, Panel, styles } from "@/platform/ui/parts";
import { SceneGrid } from "@/platform/ui/scene-grid";
import { AlsoIncluded, Cover, RecordLines, shop } from "@/platform/ui/shop-parts";
import { addItem } from "../actions";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await readProduct({ slug: (await params).slug });
  return found?.product.status === "published" ? { title: `${found.product.title} | Serrian Tide Shop`, description: found.product.summary } : { title: "Shop | Serrian Tide" };
}

export default async function ProductPage({ params }: Props) {
  const found = await readProduct({ slug: (await params).slug }), member = await currentMember();
  if (!found?.live) notFound();
  const { product, live } = found;
  const owned = member ? (await ownsProduct(db as unknown as Transaction, member.id, [product.id])).size > 0 : false;
  const mine = member?.id === product.sellerId || (product.official && !!member?.permissions.has("store.products"));
  // Off-sale products stay visible to people who own them and to the people who run them.
  if (product.status !== "published" && !owned && !mine && !member?.permissions.has("store.review")) notFound();
  const [contents, along, settings] = await Promise.all([describeContents(live.contents), alsoIncluded(product.sellerId, live.contents), readSettings()]);
  const canPay = !!paymentProvider() || product.priceCents === 0;
  return <main className={styles.page}>
    <div className={styles.split}>
      <div className={styles.stack}>
        <SceneGrid className={shop.hero} scenes={product.id}><article><Cover product={product} /></article></SceneGrid>
        <Panel title="About this product"><p className={shop.prose}>{product.description || product.summary}</p></Panel>
        <Panel title="What’s included"><RecordLines entries={contents} note="Use them in the Campaigns you run" /><ul className={styles.lines}>{contents.filter(entry => entry.item.type !== "record").map((entry, index) => <li key={index}>
          <span><span className={styles.strong}>{entry.slug ? <Link href={`/shop/${entry.slug}`}>{entry.name}</Link> : entry.name}</span><span className={styles.quiet} style={{ display: "block" }}>{entry.detail}{entry.bytes ? `, ${bytes(entry.bytes)}` : ""}</span></span><Badge tone="violet">{entry.kind}</Badge>
        </li>)}</ul><AlsoIncluded records={along} /></Panel>
        {live.number > 1 && <Panel title="Updates"><ul className={styles.lines}>{found.versions.filter(version => version.status === "approved").map(version => <li key={version.id}><span>Version {version.number}{version.notes && <span className={styles.quiet} style={{ display: "block" }}>{version.notes}</span>}</span><span className={styles.quiet}>{day(version.decidedAt)}</span></li>)}</ul></Panel>}
      </div>
      <div className={styles.sticky}><section className={styles.panel}><div className={styles.stack}>
        <div><p className={styles.gold}>{found.category}</p><h1 style={{ fontSize: "1.8rem", lineHeight: 1.2, color: "var(--st-text-strong)", margin: ".2rem 0 .4rem" }}>{product.title}</h1><p>{product.summary}</p></div>
        <p className={`${shop.price} ${shop.big}`}>{price(product.priceCents, settings["store.currency"])}</p>
        {product.status !== "published" && <Notice tone="warn">This product isn’t on sale right now.</Notice>}
        {owned ? <><Notice tone="good">You own this.</Notice><Link className={`${styles.button} ${styles.primary}`} href="/shop/library">Open your Library</Link></>
          : mine ? <Link className={styles.button} href={`/shop/sell/${product.id}`}>Edit this product</Link>
          : product.status === "published" && (settings["store.open"] && canPay ? <ActionForm action={addItem}><input type="hidden" name="product" value={product.id} /><Submit tone="primary">Add to cart</Submit></ActionForm>
            : <Notice>{settings["store.open"] ? "Payments aren’t set up yet, so this can’t be bought right now." : "The Shop is closed for new orders right now."}</Notice>)}
        <Facts items={[["Made by", product.official ? "Serrian Tide" : found.seller], ["Version", String(live.number)], ["Updated", day(live.decidedAt)]]} />
        <p className={styles.quiet}>A one-time purchase. It stays in your Library, including future updates, even if you end a membership.</p>
      </div></section></div>
    </div>
  </main>;
}
