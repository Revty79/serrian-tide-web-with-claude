"use server";

import { redirect } from "next/navigation";
import { act, text, type ActionResult } from "@/platform/action";
import { currentMember, Refused, requireMember } from "@/platform/authority/access";
import { requireReason } from "@/platform/authority/accounts";
import { changeContents, createProduct, saveListing, savePrice, setOnSale, submitProduct, withdrawSubmission } from "@/platform/store/catalog";
import { readMoney } from "@/platform/store/money";
import { addToCart, cancelOrder, checkout, readOrder, receiveNotification, redeliver, removeFromCart, requestRefund } from "@/platform/store/orders";
import { providerById, sandboxNotification } from "@/platform/store/provider";
import type { Deliverable } from "@/db/platform/store";

export async function addItem(_: ActionResult | null, form: FormData) {
  const member = await currentMember();
  if (!member) redirect("/login");
  const result = await act(async () => { await addToCart(member.id, text(form, "product")); return "Added to your cart."; }, "/shop/cart");
  if (result.ok) redirect("/shop/cart");
  return result;
}
export async function removeItem(form: FormData) {
  const member = await requireMember();
  await act(async () => { await removeFromCart(member.id, text(form, "product")); return ""; }, "/shop/cart");
}
export async function placeOrder(_: ActionResult | null, form: FormData) {
  let next = "";
  const result = await act(async () => {
    next = await checkout((await requireMember()).id, text(form, "request"), text(form, "code"), Number(form.get("total")));
    return "";
  }, "/shop/cart", "/shop/orders", "/shop/library");
  if (result.ok) redirect(next);
  return result;
}

/** The test payment page. It sends the same signed message a payment company would. */
export async function finishTestPayment(_: ActionResult | null, form: FormData) {
  const id = text(form, "order"), choice = text(form, "result");
  let next = "";
  const result = await act(async () => {
    const member = await requireMember(), found = await readOrder({ id });
    if (!found || found.order.userId !== member.id || !providerById(found.order.provider)?.test || !found.order.providerReference) throw new Refused("This test payment isn’t available.");
    next = found.order.kind === "subscription" && choice === "succeeded" ? "/profile/membership" : `/shop/orders/${found.order.number}`;
    if (choice === "canceled") { await cancelOrder(member.id, id); return "Canceled."; }
    const { body, headers } = sandboxNotification({ type: choice === "succeeded" ? "payment.succeeded" : "payment.failed", reference: found.order.providerReference, amountCents: found.order.totalCents, currency: found.order.currency, ...(found.order.kind === "subscription" ? { subscriptionReference: "test_sub_" + id } : {}) });
    await receiveNotification(found.order.provider, body, headers);
    return "Done.";
  }, "/shop/orders", "/shop/library", "/profile/membership");
  if (result.ok) redirect(next);
  return result;
}
export async function askRefund(_: ActionResult | null, form: FormData) {
  return act(async () => {
    await requestRefund((await requireMember()).id, text(form, "line"), requireReason(form.get("reason")));
    return "Your request was sent. You’ll see the decision here.";
  }, "/shop/orders/[number]");
}
export async function retryDelivery(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const problems = await redeliver((await requireMember()).id, text(form, "entitlement"));
    if (problems.length) throw new Refused(problems[0]);
    return "It’s ready.";
  }, "/shop/library");
}

/* ---------- Selling ---------- */

export async function newProduct(_: ActionResult | null, form: FormData) {
  let id = "";
  const official = form.has("official");
  const result = await act(async () => { id = await createProduct((await requireMember()).id, { title: text(form, "title", 120), categoryId: text(form, "category"), official }); return ""; }, "/shop/sell", "/admin/store");
  if (result.ok) redirect(`/shop/sell/${id}`);
  return result;
}
export async function editListing(_: ActionResult | null, form: FormData) {
  return act(async () => {
    await saveListing((await requireMember()).id, text(form, "id"), { title: text(form, "title", 120), summary: text(form, "summary", 200), description: text(form, "description", 10_000), categoryId: text(form, "category"), scene: text(form, "scene") });
    return "Saved.";
  }, "/shop/sell/[productId]");
}
export async function editPrice(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const cents = readMoney(text(form, "price"));
    if (cents === undefined) throw new Refused("Enter a price like 4.99.");
    await savePrice((await requireMember()).id, text(form, "id"), cents);
    return "Price saved.";
  }, "/shop/sell/[productId]", "/shop");
}
export async function editContents(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const member = await requireMember(), id = text(form, "id"), added = text(form, "add");
    if (form.has("remove")) { await changeContents(member.id, id, { remove: Number(form.get("remove")) }); return "Removed."; }
    if (!added) throw new Refused("Choose something to add.");
    const [type, value, version] = added.split("|");
    const item: Deliverable = type === "world" ? { type, worldId: value } : type === "artwork" ? { type, collectionId: value, version: Number(version) } : { type: "product", productId: value };
    await changeContents(member.id, id, { add: item });
    return "Added.";
  }, "/shop/sell/[productId]");
}
export async function sendProduct(_: ActionResult | null, form: FormData) {
  return act(async () => submitProduct((await requireMember()).id, text(form, "id")), "/shop/sell/[productId]", "/shop", "/admin/store");
}
export async function pullProduct(_: ActionResult | null, form: FormData) {
  return act(async () => { await withdrawSubmission((await requireMember()).id, text(form, "id")); return "Withdrawn. You can edit it again."; }, "/shop/sell/[productId]");
}
export async function sellProduct(_: ActionResult | null, form: FormData) {
  const on = text(form, "on") === "true";
  return act(async () => { await setOnSale((await requireMember()).id, text(form, "id"), on); return on ? "Back on sale." : "Taken off sale. Customers keep what they bought."; }, "/shop/sell/[productId]", "/shop");
}
export async function editNotes(_: ActionResult | null, form: FormData) {
  return act(async () => { await changeContents((await requireMember()).id, text(form, "id"), { notes: text(form, "notes", 1000) }); return "Saved."; }, "/shop/sell/[productId]");
}
