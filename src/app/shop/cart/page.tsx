import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { pageMember } from "@/platform/authority/access";
import { money, price } from "@/platform/store/money";
import { readCart } from "@/platform/store/orders";
import { paymentProvider } from "@/platform/store/provider";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { Empty, Notice, Page, Panel, styles } from "@/platform/ui/parts";
import { SceneGrid } from "@/platform/ui/scene-grid";
import { Cover, shop } from "@/platform/ui/shop-parts";
import { placeOrder, removeItem } from "../actions";

export const metadata: Metadata = { title: "Cart | Serrian Tide" };

export default async function CartPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const member = await pageMember(), code = ((await searchParams).code ?? "").slice(0, 40);
  const cart = await readCart(member.id, code), provider = paymentProvider(), free = cart.totalCents === 0;
  return <Page title="Your Cart" eyebrow="The Shop" scene="shop">
    {!cart.items.length && !cart.unavailable.length ? <Panel><Empty>Your cart is empty. <Link href="/shop">Browse the Shop</Link></Empty></Panel> : <div className={styles.split}>
      <div className={styles.stack}>
        <Panel title="Items"><SceneGrid scenes={cart.items.map(item => item.id).join()}><ul className={styles.lines}>
          {cart.items.map(item => { const line = cart.lines.find(entry => entry.productId === item.id)!; return <li key={item.id}>
            <article className={shop.item}><Cover product={item} className={shop.thumb} /><span><Link href={`/shop/${item.slug}`}>{item.title}</Link>{line.discountCents > 0 && <span className={styles.quiet} style={{ display: "block" }}>{cart.offer?.name}, {cart.offer?.percent}% off</span>}</span></article>
            <span className={styles.row}><span className={shop.price}>{price(line.totalCents, cart.currency)}</span><form action={removeItem}><input type="hidden" name="product" value={item.id} /><button type="submit" className={`${styles.button} ${styles.small}`} aria-label={`Remove ${item.title}`}>Remove</button></form></span>
          </li>; })}
          {cart.unavailable.map(item => <li key={item.id}><span>{item.title}<span className={styles.quiet} style={{ display: "block" }}>You already own this, or it’s no longer on sale. It won’t be charged.</span></span><form action={removeItem}><input type="hidden" name="product" value={item.id} /><button type="submit" className={`${styles.button} ${styles.small}`} aria-label={`Remove ${item.title}`}>Remove</button></form></li>)}
        </ul></SceneGrid></Panel>
        <Panel title="Promotion code"><form className={styles.toolbar} style={{ marginBottom: 0 }}><label className={styles.field}>Code<input name="code" defaultValue={code} autoComplete="off" /></label><button type="submit" className={styles.button}>Apply</button></form>
          {code && <p className={styles.message} data-ok={!cart.problem} role="status" style={{ marginTop: ".6rem" }}>{cart.problem ?? (cart.offer?.code?.toUpperCase() === code.trim().toUpperCase() ? `${cart.offer.name} applied.` : "A better discount is already applied.")}</p>}
        </Panel>
      </div>
      <div className={styles.sticky}><Panel title="Summary">
        <div className={shop.total}><span>Subtotal</span><span>{money(cart.subtotalCents, cart.currency)}</span></div>
        {cart.discountCents > 0 && <div className={shop.total} style={{ border: 0, fontSize: "inherit", fontWeight: 400 }}><span>{cart.offer?.name}</span><span>−{money(cart.discountCents, cart.currency)}</span></div>}
        <div className={shop.total}><span>Total</span><span>{money(cart.totalCents, cart.currency)}</span></div>
        <div className={styles.stack} style={{ marginTop: "1rem" }}>
          {provider?.test && !free && <Notice tone="warn">Test payments are on. No money will be charged.</Notice>}
          {!cart.open ? <Notice tone="warn">The Shop is closed for new orders right now.</Notice> : !provider && !free ? <Notice tone="warn">Payments aren’t set up yet, so only free products can be ordered.</Notice>
            : cart.items.length > 0 && <ActionForm action={placeOrder}>
              {/* A fresh page makes a new order. Pressing the button twice doesn't. */}
              <input type="hidden" name="request" value={randomUUID()} /><input type="hidden" name="total" value={cart.totalCents} /><input type="hidden" name="code" value={cart.problem ? "" : code} />
              <Submit tone="primary">{free ? "Get it free" : "Continue to payment"}</Submit>
            </ActionForm>}
        </div>
      </Panel></div>
    </div>}
  </Page>;
}
