"use server";

import { act, text, type ActionResult } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { assignStaffRole, saveStaffRole, transferOwnership } from "@/platform/authority/accounts";

export async function saveRole(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const member = await requireMember("staff.manage"), id = text(form, "id") || null;
    await saveStaffRole(member.id, id, { name: text(form, "name"), description: text(form, "description"), permissions: form.getAll("permission").map(String), retired: form.has("retired") });
    return id ? "Staff role saved." : "Staff role created.";
  }, "/admin/staff");
}
export async function assignRole(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const enabled = text(form, "enabled") !== "false";
    await assignStaffRole((await requireMember("staff.manage")).id, text(form, "username"), text(form, "role"), enabled);
    return enabled ? "Added to staff." : "Removed from this role.";
  }, "/admin/staff");
}
export async function handOver(_: ActionResult | null, form: FormData) {
  return act(async () => {
    if (text(form, "confirm") !== "TRANSFER OWNERSHIP") throw new Refused("Type TRANSFER OWNERSHIP to confirm.");
    await transferOwnership((await requireMember("staff.manage")).id, text(form, "username"));
    return "Ownership was handed over. You remain an administrator.";
  }, "/admin/staff", "/admin");
}
