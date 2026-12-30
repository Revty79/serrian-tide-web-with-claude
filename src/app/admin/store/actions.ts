"use server";

import { db } from "@/db";
import { act, text, type ActionResult } from "@/platform/action";
import { confirmPermission, Refused, requireMember } from "@/platform/authority/access";
import { requireReason } from "@/platform/authority/accounts";
import { saveSettings } from "@/platform/authority/settings";
import { decideProduct, recordPayout, saveCategory, savePromotion, suspendProduct } from "@/platform/store/catalog";
import { readMoney } from "@/platform/store/money";
import { decideRefund, grantProduct, openRefund, receiveNotification } from "@/platform/store/orders";
import { providerById, sandboxNotification } from "@/platform/store/provider";

const required = (value: string) => {
  const cents = readMoney(value);
  if (!cents) throw new Refused("Enter an amount like 4.99.");
  return cents;
};
/** Whole number, or null when left empty. */
const optional = (value: string, message: string) => {
  if (!value) return null;
  if (!/^\d{1,9}$/.test(value)) throw new Refused(message);
  return Number(value);
};

export async function decide(_: ActionResult | null, form: FormData) {
  const approved = text(form, "decision") === "approve";
  return act(async () => { await decideProduct((await requireMember("store.review")).id, text(form, "version"), approved, text(form, "note", 1000)); return approved ? "Published." : "Returned to the creator."; }, "/admin/store/reviews", "/shop");
}
export async function suspend(_: ActionResult | null, form: FormData) {
  const suspended = text(form, "suspended") === "true";
  return act(async () => { await suspendProduct((await requireMember("store.review")).id, text(form, "product"), suspended, requireReason(form.get("reason"))); return suspended ? "Suspended. Customers keep what they bought." : "Back on sale."; }, "/admin/store/reviews", "/shop");
}
export async function editCategory(_: ActionResult | null, form: FormData) {
  return act(async () => { await saveCategory((await requireMember("store.products")).id, text(form, "id") || null, text(form, "name", 60), !text(form, "id") || form.has("active")); return "Saved."; }, "/admin/store", "/shop");
}
export async function giveProduct(_: ActionResult | null, form: FormData) {
  return act(async () => { await grantProduct((await requireMember("store.orders")).id, text(form, "username"), text(form, "product"), requireReason(form.get("reason"))); return "It’s in their Library."; }, "/admin/store/orders");
}
export async function beginRefund(_: ActionResult | null, form: FormData) {
  return act(async () => { await openRefund((await requireMember("store.refund")).id, text(form, "line"), requireReason(form.get("reason"))); return "Opened. Decide it in Refunds."; }, "/admin/store/orders/[number]", "/admin/store/refunds");
}
export async function settleRefund(_: ActionResult | null, form: FormData) {
  const approve = text(form, "decision") === "approve";
  return act(async () => {
    const access = text(form, "access");
    if (approve && access !== "keep" && access !== "remove") throw new Refused("Choose whether they keep access.");
    await decideRefund((await requireMember("store.refund")).id, text(form, "id"), { approve, amountCents: approve ? required(text(form, "amount")) : 0, removeAccess: access === "remove", note: requireReason(form.get("note")) });
    return approve ? "Refunded." : "Declined.";
  }, "/admin/store/refunds", "/admin/store/orders/[number]");
}
export async function editPromotion(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const start = text(form, "start"), end = text(form, "end");
    await savePromotion((await requireMember("store.promotions")).id, text(form, "id") || null, {
      name: text(form, "name", 80), code: text(form, "code", 30).toUpperCase() || null, percent: Number(form.get("percent")), productId: text(form, "product") || null,
      startsAt: start ? new Date(start + "T00:00:00") : new Date(), endsAt: end ? new Date(end + "T23:59:59") : null,
      maximumUses: optional(text(form, "uses"), "Enter a whole number of uses, or leave it empty."), active: !text(form, "id") || form.has("active"),
    });
    return "Saved.";
  }, "/admin/store/promotions", "/shop/cart");
}
export async function addPayout(_: ActionResult | null, form: FormData) {
  return act(async () => { await recordPayout((await requireMember("store.rules")).id, text(form, "seller"), required(text(form, "amount")), requireReason(form.get("note"))); return "Recorded."; }, "/admin/store/creators", "/shop/sell");
}
export async function saveRules(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const actor = await requireMember("store.rules"), commission = text(form, "commission"), access = text(form, "access");
    if (commission && !/^\d{1,2}(\.\d{1,2})?$|^100$/.test(commission)) throw new Refused("Enter a commission from 0 to 100, like 15 or 12.5.");
    await db.transaction(async tx => {
      await confirmPermission(tx, actor.id, "store.rules");
      await saveSettings(tx, actor.id, {
        "store.open": form.has("open"), "store.commissionBps": commission ? Math.round(Number(commission) * 100) : null,
        "store.refundWindowDays": optional(text(form, "days"), "Enter a whole number of days, or leave it empty."),
        "store.refundRemovesAccess": access === "ask" ? null : access === "remove", "hosting.enforceLimits": form.has("limits"),
      });
    });
    return "Rules saved.";
  }, "/admin/store/rules", "/shop", "/profile/membership");
}

/** Sends the message a payment company would send for a subscription. Only while test payments are on. */
export async function testRenewal(_: ActionResult | null, form: FormData) {
  return act(async () => {
    await requireMember("store.rules");
    const provider = text(form, "provider"), type = text(form, "event");
    if (!providerById(provider)?.test) throw new Refused("This only works with test payments.");
    if (type !== "subscription.renewed" && type !== "subscription.payment-failed" && type !== "subscription.ended") throw new Refused("Choose what happens.");
    const { body, headers } = sandboxNotification({ type, reference: text(form, "reference"), ...(type === "subscription.renewed" ? { amountCents: Number(form.get("cents")), currency: text(form, "currency") } : {}) });
    const [outcome] = await receiveNotification(provider, body, headers);
    return { renewed: "Renewed for another period.", "past-due": "The payment failed. They keep access until the period ends.", ended: "Billing ended. They keep access until the period ends." }[outcome] ?? `Result: ${outcome}.`;
  }, "/admin/memberships", "/profile/membership");
}
