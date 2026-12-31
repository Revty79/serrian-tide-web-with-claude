"use server";

import { redirect } from "next/navigation";
import type { Resource } from "@/db/membership-schema";
import { act, text, type ActionResult } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { openTools } from "@/platform/membership/service";
import { changePlan, setRenewal, subscribe } from "@/platform/store/orders";

const interval = (form: FormData) => {
  const value = text(form, "interval");
  if (value !== "month" && value !== "year") throw new Refused("Choose monthly or yearly.");
  return value;
};
export async function startPlan(_: ActionResult | null, form: FormData) {
  let next = "";
  const result = await act(async () => {
    const [every, cents] = text(form, "rate").split(":");
    if (every !== "month" && every !== "year") throw new Refused("Choose monthly or yearly.");
    next = await subscribe((await requireMember()).id, text(form, "request"), { kind: "plan", planId: text(form, "plan"), quantity: 1, interval: every }, Number(cents));
    return "";
  });
  if (result.ok) redirect(next);
  return result;
}
export async function openMyTools() {
  return act(async () => { await openTools((await requireMember()).id); return "The Heavens is open to you. Find it on your dashboard."; }, "/profile/membership", "/access");
}
export async function startHosting(_: ActionResult | null, form: FormData) {
  let next = "";
  const result = await act(async () => {
    const quantity = Number(form.get("quantity"));
    next = await subscribe((await requireMember()).id, text(form, "request"), { kind: "hosting", resource: text(form, "resource") as Resource, quantity, interval: "month" }, Number(form.get("cents")) * quantity);
    return "";
  });
  if (result.ok) redirect(next);
  return result;
}
export async function changeRenewal(_: ActionResult | null, form: FormData) {
  const renews = text(form, "renews") === "true";
  return act(async () => { await setRenewal((await requireMember()).id, text(form, "id"), renews); return renews ? "It will renew as usual." : "It won’t renew. You keep it until the end of the paid period."; }, "/profile/membership");
}
export async function switchPlan(_: ActionResult | null, form: FormData) {
  return act(async () => { await changePlan((await requireMember()).id, text(form, "id"), text(form, "plan"), interval(form)); return "Your change is saved. It starts with your next renewal."; }, "/profile/membership");
}
