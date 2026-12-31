import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { allowance, hostingProduct, membershipPlan, membershipTerm, subscription, type Resource } from "@/db/membership-schema";
import { cartItem, entitlement, ledgerEntry, orderLine, paymentEvent, product, promotion, refund, storeOrder } from "@/db/store-schema";
import { PAID_REMAINDER } from "../membership/level";
import { confirmPermission, Refused, type Connection, type Transaction } from "../authority/core";
import { recordEvent } from "../authority/history";
import { readSettings } from "../authority/settings";
import { deliver, giveCreatorAccess, ownsProduct, withdraw } from "./fulfillment";
import { addPeriod, commissionOn, money, type Offer, priceOrder } from "./money";
import { paymentProvider, providerById, type ProviderEvent } from "./provider";

const lockCustomer = (tx: Transaction, userId: string) => tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
export type Order = typeof storeOrder.$inferSelect;

/* ---------- Cart ---------- */

export async function addToCart(userId: string, productId: string) {
  await db.transaction(async tx => {
    const [item] = await tx.select().from(product).where(eq(product.id, productId));
    if (!item || item.status !== "published") throw new Refused("This product isn’t available right now.");
    if (item.sellerId === userId && !item.official) throw new Refused("This is your own product.");
    if ((await ownsProduct(tx, userId, [productId])).size) throw new Refused("You already own this. Find it in your Library.");
    await tx.insert(cartItem).values({ userId, productId }).onConflictDoNothing();
  });
}
export const removeFromCart = (userId: string, productId: string) => db.delete(cartItem).where(and(eq(cartItem.userId, userId), eq(cartItem.productId, productId)));

async function offers(connection: Connection): Promise<Offer[]> {
  // Names are written out because this counts orders for each promotion inside one query.
  const rows = await connection.select({ offer: promotion, uses: sql<number>`(select count(*)::int from store_order o where o.promotion_id = promotion.id
    and (o.status in ('paid','partially-refunded','refunded') or (o.status = 'pending' and o.created_at > now() - interval '1 hour')))` })
    .from(promotion).where(eq(promotion.active, true));
  return rows.map(({ offer, uses }) => ({ ...offer, uses }));
}

export async function readCart(userId: string, code = "", connection: Connection = db) {
  const rows = await connection.select({ item: product }).from(cartItem).innerJoin(product, eq(product.id, cartItem.productId)).where(eq(cartItem.userId, userId)).orderBy(asc(cartItem.addedAt));
  const owned = await ownsProduct(connection as Transaction, userId, rows.map(row => row.item.id));
  const usable = rows.map(row => row.item).filter(item => item.status === "published" && item.priceCents !== null && !owned.has(item.id));
  const settings = await readSettings(connection);
  const priced = priceOrder(usable.map(item => ({ productId: item.id, priceCents: item.priceCents! })), await offers(connection), code, new Date());
  return { ...priced, items: usable, unavailable: rows.map(row => row.item).filter(item => !usable.includes(item)), currency: settings["store.currency"], open: settings["store.open"], commissionBps: settings["store.commissionBps"] };
}
export const cartCount = async (userId: string) => (await db.select({ n: sql<number>`count(*)::int` }).from(cartItem).where(eq(cartItem.userId, userId)))[0].n;

/* ---------- Checkout ---------- */

/** One order per button press, however many times it is sent. Returns where to go next. */
export async function checkout(userId: string, requestId: string, code: string, expectedTotal: number) {
  const { order, repeated } = await db.transaction(async tx => {
    await lockCustomer(tx, userId);
    const [same] = await tx.select().from(storeOrder).where(and(eq(storeOrder.userId, userId), eq(storeOrder.requestId, requestId)));
    if (same) return { order: same, repeated: true };
    const cart = await readCart(userId, code, tx);
    if (!cart.open) throw new Refused("The Shop is closed for new orders right now.");
    if (!cart.items.length) throw new Refused("Your cart is empty.");
    if (cart.problem) throw new Refused(cart.problem);
    if (cart.totalCents !== expectedTotal) throw new Refused("A price or discount changed. Review the new total, then try again.");
    const provider = paymentProvider();
    if (cart.totalCents > 0 && !provider) throw new Refused("Payments aren’t set up yet, so only free products can be ordered.");
    const [created] = await tx.insert(storeOrder).values({
      userId, requestId, kind: "products", currency: cart.currency, subtotalCents: cart.subtotalCents, discountCents: cart.discountCents, totalCents: cart.totalCents,
      promotionId: cart.offer?.id ?? null, provider: cart.totalCents > 0 ? provider!.id : "free",
    }).returning();
    await tx.insert(orderLine).values(cart.lines.map(line => {
      const item = cart.items.find(entry => entry.id === line.productId)!;
      if (!item.official && line.totalCents > 0 && cart.commissionBps === null) throw new Refused(`${item.title} can’t be sold until the Website Owner sets the Shop’s commission.`);
      return { orderId: created.id, productId: item.id, versionId: item.liveVersionId, sellerId: item.sellerId, title: item.title, priceCents: line.priceCents, discountCents: line.discountCents, totalCents: line.totalCents, commissionBps: item.official ? null : cart.commissionBps ?? 0 };
    }));
    if (created.totalCents === 0) await settle(tx, created, null);
    return { order: created, repeated: false };
  });
  return payFor(order, null, repeated);
}

async function payFor(order: Order, recurring: "month" | "year" | null, repeated: boolean) {
  if (order.provider === "free" || order.status !== "pending") return `/shop/orders/${order.number}`;
  const provider = providerById(order.provider);
  if (!provider) throw new Refused("Payments aren’t set up right now.");
  if (repeated && order.providerReference && provider.test) return `/shop/pay/${order.id}`;
  try {
    const payment = await provider.startPayment({ orderId: order.id, number: order.number, amountCents: order.totalCents, currency: order.currency, recurring });
    await db.update(storeOrder).set({ providerReference: payment.reference }).where(eq(storeOrder.id, order.id));
    return payment.url;
  } catch (error) {
    console.error(error);
    await db.update(storeOrder).set({ status: "failed" }).where(and(eq(storeOrder.id, order.id), eq(storeOrder.status, "pending")));
    throw new Refused("The payment couldn’t start. You haven’t been charged. Try again.");
  }
}

export async function cancelOrder(userId: string, orderId: string) {
  const [order] = await db.select().from(storeOrder).where(and(eq(storeOrder.id, orderId), eq(storeOrder.userId, userId)));
  if (!order || order.status !== "pending") throw new Refused("This order can’t be canceled any more.");
  if (order.providerReference) await providerById(order.provider)?.cancelPayment(order.providerReference);
  await db.update(storeOrder).set({ status: "canceled" }).where(and(eq(storeOrder.id, order.id), eq(storeOrder.status, "pending")));
}

/* ---------- Payment notifications ---------- */

/** Everything a successful payment does, in one transaction with recording it. */
async function settle(tx: Transaction, order: Order, event: ProviderEvent | null) {
  await tx.update(storeOrder).set({ status: "paid", paidAt: new Date() }).where(eq(storeOrder.id, order.id));
  if (order.kind === "subscription") return startSubscription(tx, order, event?.subscriptionReference ?? order.providerReference!);
  for (const line of await tx.select().from(orderLine).where(eq(orderLine.orderId, order.id))) {
    const [owned] = await tx.insert(entitlement).values({ userId: order.userId, productId: line.productId!, versionId: line.versionId!, source: "purchase", orderLineId: line.id }).onConflictDoNothing().returning();
    if (owned) await deliver(tx, owned.id, `Order ${order.number}`);
    // Official products belong to the site, so only creators' sales go in the earnings record.
    if (line.commissionBps !== null && line.totalCents > 0) {
      await tx.insert(ledgerEntry).values({ sellerId: line.sellerId!, kind: "sale", amountCents: line.totalCents, currency: order.currency, lineId: line.id });
      const fee = commissionOn(line.totalCents, line.commissionBps);
      if (fee) await tx.insert(ledgerEntry).values({ sellerId: line.sellerId!, kind: "commission", amountCents: -fee, currency: order.currency, lineId: line.id });
    }
    await tx.delete(cartItem).where(and(eq(cartItem.userId, order.userId), eq(cartItem.productId, line.productId!)));
  }
}

async function applyEvent(providerId: string, event: ProviderEvent) {
  return db.transaction(async tx => {
    const [first] = await tx.insert(paymentEvent).values({ provider: providerId, eventId: event.id, type: event.type, outcome: "processing" }).onConflictDoNothing().returning();
    if (!first) return "duplicate";
    const finish = async (outcome: string, orderId: string | null = null) => {
      await tx.update(paymentEvent).set({ outcome, orderId }).where(and(eq(paymentEvent.provider, providerId), eq(paymentEvent.eventId, event.id)));
      return outcome;
    };
    if (event.type.startsWith("subscription.")) return finish(await applySubscriptionEvent(tx, providerId, event));
    const [order] = await tx.select().from(storeOrder).where(and(eq(storeOrder.provider, providerId), eq(storeOrder.providerReference, event.reference))).for("update");
    if (!order) return finish("unknown-order");
    if (event.type === "payment.succeeded") {
      if (["paid", "partially-refunded", "refunded"].includes(order.status)) return finish("already-paid", order.id);
      if (event.amountCents !== order.totalCents || event.currency?.toUpperCase() !== order.currency.toUpperCase()) {
        await recordEvent(tx, { actorId: null, targetId: order.userId, action: "store.payment-mismatch", subject: `Order ${order.number}`, reason: "The amount paid doesn’t match the order. Nothing was delivered.", resulting: { paid: event.amountCents ?? null, expected: order.totalCents } });
        return finish("amount-mismatch", order.id);
      }
      // A payment that arrives after the order failed or was canceled is still a payment, so it is honored.
      await lockCustomer(tx, order.userId);
      await settle(tx, order, event);
      return finish("paid", order.id);
    }
    if (order.status !== "pending") return finish("ignored", order.id);
    await tx.update(storeOrder).set({ status: event.type === "payment.failed" ? "failed" : "canceled" }).where(eq(storeOrder.id, order.id));
    return finish(event.type === "payment.failed" ? "failed" : "canceled", order.id);
  });
}

export async function receiveNotification(providerId: string, body: string, headers: Headers) {
  const provider = providerById(providerId);
  if (!provider) throw new Refused("This payment provider isn’t in use.");
  const outcomes: string[] = [];
  for (const event of provider.readNotification(body, headers)) outcomes.push(await applyEvent(provider.id, event));
  return outcomes;
}

/* ---------- Subscriptions ---------- */

type SubscriptionRequest = NonNullable<Order["subscriptionRequest"]>;

/** Paid subscriptions last to the end of the paid period, then end unless renewed. */
async function closeLapsed(tx: Transaction, userId: string) {
  await tx.update(subscription).set({ status: "ended", endedAt: new Date() }).where(and(eq(subscription.userId, userId), sql`${subscription.status} <> 'ended' and ${subscription.periodEnd} < now()`));
}

export async function subscribe(userId: string, requestId: string, request: SubscriptionRequest, expectedCents: number) {
  const result = await db.transaction(async tx => {
    await lockCustomer(tx, userId);
    const [same] = await tx.select().from(storeOrder).where(and(eq(storeOrder.userId, userId), eq(storeOrder.requestId, requestId)));
    if (same) return { order: same, repeated: true };
    const settings = await readSettings(tx), provider = paymentProvider();
    if (!settings["store.open"]) throw new Refused("The Shop is closed for new orders right now.");
    if (!provider) throw new Refused("Payments aren’t set up yet.");
    await closeLapsed(tx, userId);
    let cents: number | null, title: string;
    if (request.kind === "plan") {
      const [plan] = await tx.select().from(membershipPlan).where(eq(membershipPlan.id, request.planId ?? ""));
      if (!plan?.active || !plan.subscribable) throw new Refused("This membership isn’t available.");
      const [current] = await tx.select().from(subscription).where(and(eq(subscription.userId, userId), eq(subscription.kind, "plan"), sql`${subscription.status} <> 'ended'`));
      if (current) throw new Refused("You already have a membership. Change it on your Membership page.");
      cents = request.interval === "year" ? plan.annualCents : plan.monthlyCents;
      title = `${plan.name} membership`;
    } else {
      if (!Number.isInteger(request.quantity) || request.quantity < 1 || request.quantity > 100) throw new Refused("Choose between 1 and 100.");
      const [extra] = await tx.select().from(hostingProduct).where(eq(hostingProduct.resource, request.resource as Resource));
      if (!extra?.active) throw new Refused("This hosting isn’t available.");
      if (request.interval !== "month") throw new Refused("Extra hosting is billed monthly.");
      cents = extra.monthlyCents === null ? null : extra.monthlyCents * request.quantity;
      title = `Extra ${request.resource}`;
    }
    if (cents === null || cents <= 0) throw new Refused("This doesn’t have a price yet.");
    if (cents !== expectedCents) throw new Refused("The price changed. Review it, then try again.");
    const [order] = await tx.insert(storeOrder).values({ userId, requestId, kind: "subscription", subscriptionRequest: request, currency: settings["store.currency"], subtotalCents: cents, totalCents: cents, provider: provider.id }).returning();
    await tx.insert(orderLine).values({ orderId: order.id, title, priceCents: cents, totalCents: cents });
    return { order, repeated: false };
  });
  return payFor(result.order, request.interval, result.repeated);
}

async function startSubscription(tx: Transaction, order: Order, reference: string) {
  const request = order.subscriptionRequest!, now = new Date(), periodEnd = addPeriod(now, request.interval);
  await closeLapsed(tx, order.userId);
  const [current] = request.kind === "plan" ? await tx.select().from(subscription).where(and(eq(subscription.userId, order.userId), eq(subscription.kind, "plan"), sql`${subscription.status} <> 'ended'`)).for("update") : [];
  if (current) {
    // Two checkouts were paid at once. Keep the money honest: note it for staff to refund.
    await recordEvent(tx, { actorId: null, targetId: order.userId, action: "store.needs-refund", subject: `Order ${order.number}`, reason: "A second membership was paid for while one was already active." });
    return;
  }
  const [made] = await tx.insert(subscription).values({
    userId: order.userId, kind: request.kind, planId: request.kind === "plan" ? request.planId : null, resource: request.kind === "hosting" ? request.resource as Resource : null,
    quantity: request.quantity, interval: request.interval, priceCents: order.totalCents, currency: order.currency, periodStart: now, periodEnd, provider: order.provider, providerReference: reference,
  }).returning();
  await tx.update(storeOrder).set({ subscriptionId: made.id }).where(eq(storeOrder.id, order.id));
  if (made.kind === "plan") {
    await tx.insert(membershipTerm).values({ userId: order.userId, planId: made.planId!, source: "subscription", subscriptionId: made.id, startsAt: now, endsAt: periodEnd, reason: `Order ${order.number}` });
    await giveCreatorAccess(tx, order.userId);
  } else {
    const [extra] = await tx.select().from(hostingProduct).where(eq(hostingProduct.resource, made.resource!));
    await tx.insert(allowance).values({ userId: order.userId, resource: made.resource!, amount: extra.units * made.quantity, source: "subscription", subscriptionId: made.id, startsAt: now, endsAt: periodEnd, reason: `Order ${order.number}` });
  }
}

async function applySubscriptionEvent(tx: Transaction, providerId: string, event: ProviderEvent) {
  const [current] = await tx.select().from(subscription).where(and(eq(subscription.provider, providerId), eq(subscription.providerReference, event.reference))).for("update");
  if (!current) return "unknown-subscription";
  if (current.status === "ended") return "already-ended";
  if (event.type === "subscription.payment-failed") {
    await tx.update(subscription).set({ status: "past_due" }).where(eq(subscription.id, current.id));
    return "past-due";
  }
  if (event.type === "subscription.ended") {
    // Access lasts to the end of what was paid for, even if billing stops early.
    await tx.update(subscription).set({ status: "ended", endedAt: new Date() }).where(eq(subscription.id, current.id));
    return "ended";
  }
  const price = current.nextPriceCents ?? current.priceCents, interval = current.nextInterval ?? current.interval, planId = current.nextPlanId ?? current.planId;
  if (event.amountCents !== price || event.currency?.toUpperCase() !== current.currency.toUpperCase()) {
    await recordEvent(tx, { actorId: null, targetId: current.userId, action: "store.payment-mismatch", subject: "Membership renewal", reason: "The renewal amount doesn’t match. The period was not extended.", resulting: { paid: event.amountCents ?? null, expected: price } });
    return "amount-mismatch";
  }
  const start = current.periodEnd > new Date() ? current.periodEnd : new Date(), periodEnd = addPeriod(start, interval);
  await tx.update(subscription).set({ status: "active", planId, interval, priceCents: price, nextPlanId: null, nextInterval: null, nextPriceCents: null, periodStart: start, periodEnd }).where(eq(subscription.id, current.id));
  if (current.kind === "plan") {
    if (planId !== current.planId && start > new Date()) {
      // The old plan finishes its paid period before the new one begins.
      await tx.update(membershipTerm).set({ subscriptionId: null, source: "complimentary", grantedBy: null, reason: PAID_REMAINDER }).where(eq(membershipTerm.subscriptionId, current.id));
      await tx.insert(membershipTerm).values({ userId: current.userId, planId: planId!, source: "subscription", subscriptionId: current.id, startsAt: start, endsAt: periodEnd, reason: "Plan change" });
    } else await tx.update(membershipTerm).set({ endsAt: periodEnd, planId: planId! }).where(eq(membershipTerm.subscriptionId, current.id));
  } else await tx.update(allowance).set({ endsAt: periodEnd }).where(eq(allowance.subscriptionId, current.id));
  const [order] = await tx.insert(storeOrder).values({ userId: current.userId, requestId: randomUUID(), kind: "subscription", status: "paid", paidAt: new Date(), currency: current.currency, subtotalCents: price, totalCents: price, provider: providerId, providerReference: event.id, subscriptionId: current.id }).returning();
  await tx.insert(orderLine).values({ orderId: order.id, title: current.kind === "plan" ? "Membership renewal" : "Hosting renewal", priceCents: price, totalCents: price });
  return "renewed";
}

async function ownSubscription(tx: Transaction, userId: string, id: string) {
  const [current] = await tx.select().from(subscription).where(and(eq(subscription.id, id), eq(subscription.userId, userId))).for("update");
  if (!current || current.status === "ended" || current.periodEnd < new Date()) throw new Refused("This subscription has already ended.");
  const provider = providerById(current.provider);
  if (!provider) throw new Refused("Payments aren’t set up right now.");
  return { current, provider };
}
export async function setRenewal(userId: string, id: string, renews: boolean) {
  await db.transaction(async tx => {
    const { current, provider } = await ownSubscription(tx, userId, id);
    await provider.setRenewal(current.providerReference, renews);
    await tx.update(subscription).set({ cancelAtPeriodEnd: !renews }).where(eq(subscription.id, id));
  });
}
export async function changePlan(userId: string, id: string, planId: string, interval: "month" | "year") {
  await db.transaction(async tx => {
    const { current, provider } = await ownSubscription(tx, userId, id);
    const [plan] = await tx.select().from(membershipPlan).where(eq(membershipPlan.id, planId));
    const cents = interval === "year" ? plan?.annualCents : plan?.monthlyCents;
    if (current.kind !== "plan" || !plan?.active || !plan.subscribable || !cents) throw new Refused("This membership isn’t available.");
    const same = current.planId === planId && current.interval === interval;
    await provider.changeRenewal(current.providerReference, { amountCents: same ? current.priceCents : cents, interval });
    await tx.update(subscription).set(same ? { nextPlanId: null, nextInterval: null, nextPriceCents: null } : { nextPlanId: planId, nextInterval: interval, nextPriceCents: cents, cancelAtPeriodEnd: false }).where(eq(subscription.id, id));
  });
}

/* ---------- Refunds ---------- */

export async function requestRefund(userId: string, lineId: string, reason: string) {
  await db.transaction(async tx => {
    const [found] = await tx.select({ line: orderLine, order: storeOrder }).from(orderLine).innerJoin(storeOrder, eq(storeOrder.id, orderLine.orderId)).where(and(eq(orderLine.id, lineId), eq(storeOrder.userId, userId))).for("update");
    if (!found || !["paid", "partially-refunded"].includes(found.order.status)) throw new Refused("This order can’t be refunded.");
    const amount = found.line.totalCents - found.line.refundedCents;
    if (amount <= 0) throw new Refused("There is nothing left to refund.");
    const days = (await readSettings(tx))["store.refundWindowDays"];
    if (days !== null && found.order.paidAt!.getTime() + days * 86_400_000 < Date.now()) throw new Refused(`Refunds can be requested for ${days} days after a purchase.`);
    const made = await tx.insert(refund).values({ orderId: found.order.id, lineId, amountCents: amount, requestedBy: userId, reason }).onConflictDoNothing().returning();
    if (!made.length) throw new Refused("You already asked for a refund. Staff will review it.");
  });
}

export async function decideRefund(actorId: string, refundId: string, input: { approve: boolean; amountCents: number; removeAccess: boolean; note: string }) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.refund");
    const [request] = await tx.select().from(refund).where(eq(refund.id, refundId)).for("update");
    if (!request || request.status !== "requested") throw new Refused("This request was already decided.");
    const [order] = await tx.select().from(storeOrder).where(eq(storeOrder.id, request.orderId)).for("update");
    const [line] = await tx.select().from(orderLine).where(eq(orderLine.id, request.lineId)).for("update");
    if (!input.approve) {
      await tx.update(refund).set({ status: "declined", decidedBy: actorId, decidedAt: new Date(), decisionNote: input.note }).where(eq(refund.id, refundId));
      await recordEvent(tx, { actorId, targetId: order.userId, action: "store.refund-declined", subject: `Order ${order.number}`, reason: input.note });
      return;
    }
    const left = line.totalCents - line.refundedCents;
    if (!Number.isInteger(input.amountCents) || input.amountCents < 1 || input.amountCents > left) throw new Refused(`Enter an amount up to ${money(left, order.currency)}.`);
    const rule = (await readSettings(tx))["store.refundRemovesAccess"], removeAccess = rule ?? input.removeAccess;
    const provider = providerById(order.provider);
    if (!provider) throw new Refused("The payment provider for this order isn’t set up.");
    // The refund's own ID stops the provider from paying twice if this is tried again.
    const { reference } = await provider.refund({ paymentReference: order.providerReference!, amountCents: input.amountCents, currency: order.currency, idempotencyKey: refundId });
    await tx.update(refund).set({ status: "completed", amountCents: input.amountCents, decidedBy: actorId, decidedAt: new Date(), decisionNote: input.note, accessRemoved: removeAccess, providerReference: reference }).where(eq(refund.id, refundId));
    await tx.update(orderLine).set({ refundedCents: line.refundedCents + input.amountCents }).where(eq(orderLine.id, line.id));
    const refunded = order.refundedCents + input.amountCents;
    await tx.update(storeOrder).set({ refundedCents: refunded, status: refunded === order.totalCents ? "refunded" : "partially-refunded" }).where(eq(storeOrder.id, order.id));
    if (line.commissionBps !== null) {
      await tx.insert(ledgerEntry).values({ sellerId: line.sellerId!, kind: "refund", amountCents: -input.amountCents, currency: order.currency, lineId: line.id, refundId });
      // Work from the totals so several partial refunds never drift by a cent.
      const left = line.totalCents - line.refundedCents, returned = commissionOn(left, line.commissionBps) - commissionOn(left - input.amountCents, line.commissionBps);
      if (returned) await tx.insert(ledgerEntry).values({ sellerId: line.sellerId!, kind: "commission-return", amountCents: returned, currency: order.currency, lineId: line.id, refundId });
    }
    if (removeAccess) {
      const [owned] = await tx.select({ id: entitlement.id }).from(entitlement).where(and(eq(entitlement.orderLineId, line.id), isNull(entitlement.revokedAt)));
      if (owned) await withdraw(tx, owned.id, `Refunded, order ${order.number}`);
      if (order.subscriptionId) {
        const [paid] = await tx.select().from(subscription).where(eq(subscription.id, order.subscriptionId)).for("update");
        if (paid && paid.status !== "ended") {
          await provider.setRenewal(paid.providerReference, false);
          await tx.update(subscription).set({ status: "ended", endedAt: new Date() }).where(eq(subscription.id, paid.id));
          await tx.update(membershipTerm).set({ closedAt: new Date() }).where(eq(membershipTerm.subscriptionId, paid.id));
          await tx.update(allowance).set({ closedAt: new Date() }).where(eq(allowance.subscriptionId, paid.id));
        }
      }
    }
    await recordEvent(tx, { actorId, targetId: order.userId, action: "store.refunded", subject: `Order ${order.number}`, reason: input.note, resulting: { amount: input.amountCents, accessRemoved: removeAccess } });
  });
}

/** Staff can start a refund for a customer who contacted support. */
export async function openRefund(actorId: string, lineId: string, reason: string) {
  return db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.refund");
    const [line] = await tx.select().from(orderLine).where(eq(orderLine.id, lineId)).for("update");
    if (!line || line.totalCents - line.refundedCents <= 0) throw new Refused("There is nothing left to refund.");
    const [made] = await tx.insert(refund).values({ orderId: line.orderId, lineId, amountCents: line.totalCents - line.refundedCents, requestedBy: actorId, reason }).onConflictDoNothing().returning();
    if (!made) throw new Refused("A refund request is already open.");
  });
}

export async function grantProduct(actorId: string, username: string, productId: string, reason: string) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.orders");
    const [person] = await tx.select().from(user).where(eq(user.username, username.trim().replace(/^@/, "").toLowerCase()));
    if (!person) throw new Refused("No account has that username. Check the spelling.");
    const [item] = await tx.select().from(product).where(eq(product.id, productId));
    if (!item?.liveVersionId) throw new Refused("Publish this product first.");
    if ((await ownsProduct(tx, person.id, [productId])).size) throw new Refused("They already own this.");
    const [made] = await tx.insert(entitlement).values({ userId: person.id, productId, versionId: item.liveVersionId, source: "grant", grantedBy: actorId, reason }).returning();
    await deliver(tx, made.id, "Given by staff");
    await recordEvent(tx, { actorId, targetId: person.id, action: "store.product-given", subject: item.title, reason });
  });
}
export async function redeliver(userId: string, entitlementId: string) {
  return db.transaction(async tx => {
    const [row] = await tx.select().from(entitlement).where(and(eq(entitlement.id, entitlementId), eq(entitlement.userId, userId)));
    if (!row) throw new Refused("This isn’t in your Library.");
    return deliver(tx, row.id, "Delivered again");
  });
}

/* ---------- Reading ---------- */

export async function listOrders({ userId, search = "", status = "", page = 1, size = 25 }: { userId?: string; search?: string; status?: string; page?: number; size?: number }) {
  const term = search.trim(), pattern = "%" + term.replace(/[\\%_]/g, "\\$&") + "%";
  const where = and(
    userId ? eq(storeOrder.userId, userId) : undefined,
    term ? or(/^\d{1,12}$/.test(term) ? eq(storeOrder.number, Number(term)) : undefined, ilike(user.name, pattern), ilike(user.username, pattern), ilike(user.email, pattern)) : undefined,
    status ? eq(storeOrder.status, status as Order["status"]) : undefined,
  );
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(storeOrder).innerJoin(user, eq(user.id, storeOrder.userId)).where(where);
  const pages = Math.max(1, Math.ceil(total / size)), current = Math.min(Math.max(1, page), pages);
  const orders = await db.select({ order: storeOrder, customer: user.name, username: user.username }).from(storeOrder).innerJoin(user, eq(user.id, storeOrder.userId)).where(where).orderBy(desc(storeOrder.number)).limit(size).offset((current - 1) * size);
  const lines = orders.length ? await db.select().from(orderLine).where(inArray(orderLine.orderId, orders.map(row => row.order.id))) : [];
  return { total, pages, page: current, orders: orders.map(row => ({ ...row, lines: lines.filter(line => line.orderId === row.order.id) })) };
}
export async function readOrder(filter: { number?: number; id?: string }) {
  const [row] = await db.select({ order: storeOrder, customer: user.name, username: user.username, email: user.email, promotion: promotion.name }).from(storeOrder).innerJoin(user, eq(user.id, storeOrder.userId)).leftJoin(promotion, eq(promotion.id, storeOrder.promotionId))
    .where(filter.id ? eq(storeOrder.id, filter.id) : eq(storeOrder.number, filter.number ?? -1));
  if (!row) return null;
  const [lines, refunds, events] = await Promise.all([
    db.select({ line: orderLine, slug: product.slug }).from(orderLine).leftJoin(product, eq(product.id, orderLine.productId)).where(eq(orderLine.orderId, row.order.id)),
    db.select().from(refund).where(eq(refund.orderId, row.order.id)).orderBy(desc(refund.createdAt)),
    db.select().from(paymentEvent).where(eq(paymentEvent.orderId, row.order.id)).orderBy(asc(paymentEvent.receivedAt)),
  ]);
  return { ...row, lines, refunds, events };
}
