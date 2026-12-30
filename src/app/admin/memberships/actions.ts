"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import type { Resource } from "@/db/platform/membership";
import { act, text, type ActionResult } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { requireReason } from "@/platform/authority/accounts";
import { endAllowance, endMembership, grantAllowance, grantMembership, saveHosting, savePlan } from "@/platform/membership/service";
import { readMoney } from "@/platform/store/money";

const PAGES = ["/admin/memberships", "/admin/users/[userId]", "/profile/membership"];
async function person(form: FormData) {
  if (text(form, "userId")) return text(form, "userId");
  const [found] = await db.select({ id: user.id }).from(user).where(eq(user.username, text(form, "username").replace(/^@/, "").toLowerCase()));
  if (!found) throw new Refused("No account has that username. Check the spelling.");
  return found.id;
}
const until = (form: FormData) => text(form, "until") ? new Date(text(form, "until") + "T23:59:59") : null;
const whole = (value: string, message: string) => { if (!/^\d{1,9}$/.test(value)) throw new Refused(message); return Number(value); };
const gigabytes = (value: string) => { if (!/^\d{1,5}(\.\d{1,3})?$/.test(value)) throw new Refused("Enter storage in GB, like 5 or 0.5."); return Math.round(Number(value) * 1_000_000_000); };
const amount = (value: string) => { const cents = readMoney(value); if (cents === undefined) throw new Refused("Enter a price like 4.99, or leave it empty."); return cents; };

export async function givePlan(_: ActionResult | null, form: FormData) {
  return act(async () => { await grantMembership((await requireMember("memberships.manage")).id, await person(form), text(form, "plan"), requireReason(form.get("reason")), until(form)); return "Membership given."; }, ...PAGES);
}
export async function endPlan(_: ActionResult | null, form: FormData) {
  return act(async () => { await endMembership((await requireMember("memberships.manage")).id, text(form, "id"), requireReason(form.get("reason"))); return "Membership ended. Nothing they made was removed."; }, ...PAGES);
}
export async function giveHosting(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const resource = text(form, "resource") as Resource, value = text(form, "amount");
    if (!["campaigns", "worlds", "storage"].includes(resource)) throw new Refused("Choose what to add.");
    await grantAllowance((await requireMember("memberships.manage")).id, await person(form), resource, resource === "storage" ? gigabytes(value) : whole(value, "Enter a whole number."), requireReason(form.get("reason")), until(form));
    return "Hosting added.";
  }, ...PAGES);
}
export async function endHosting(_: ActionResult | null, form: FormData) {
  return act(async () => { await endAllowance((await requireMember("memberships.manage")).id, text(form, "id"), requireReason(form.get("reason"))); return "Extra hosting ended."; }, ...PAGES);
}
export async function editPlan(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const limit = (name: string) => text(form, name) ? whole(text(form, name), "Enter whole numbers, or leave a limit empty for unlimited.") : null;
    await savePlan((await requireMember("store.rules")).id, text(form, "id"), {
      name: text(form, "name", 40) || (() => { throw new Refused("Name this plan."); })(), description: text(form, "description", 300), campaigns: limit("campaigns"), worlds: limit("worlds"), storageBytes: gigabytes(text(form, "storage")),
      publishing: form.has("publishing"), subscribable: form.has("subscribable"), active: form.has("active"), monthlyCents: amount(text(form, "monthly")), annualCents: amount(text(form, "annual")),
    });
    return "Saved. Current subscribers keep the price they agreed to.";
  }, ...PAGES);
}
export async function editHosting(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const resource = text(form, "resource") as Resource, units = text(form, "units");
    await saveHosting((await requireMember("store.rules")).id, resource, resource === "storage" ? gigabytes(units) : whole(units, "Enter how many one unit adds."), amount(text(form, "monthly")), form.has("active"));
    return "Saved.";
  }, ...PAGES);
}
