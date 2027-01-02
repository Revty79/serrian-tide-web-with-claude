"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { setUserRoleInTransaction } from "@/features/authorization/user-role-service";
import { permanentlyDeleteAdminAccount } from "@/features/lifecycle/admin-account-lifecycle-service";
import { auth } from "@/lib/auth";
import { act, text, type ActionResult } from "@/platform/action";
import { setLevel } from "@/platform/membership/service";
import { requireMember } from "@/platform/authority/access";
import { endSessions, makePasswordLink, setAccountStatus } from "@/platform/authority/accounts";

export type DeleteAdminAccountActionResult =
  | { ok: true; deletedUserId: string }
  | { ok: false; message: string };

export type PasswordLinkResult = ActionResult & { link: string };

export async function setAccountLevel(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return act(async () => {
    const level = text(formData, "level"), name = await setLevel((await requireMember()).id, text(formData, "userId"), level);
    return name === "No access" ? "This account can sign in, but nothing is open to it." : `Level set: ${name}`;
  }, "/admin/users", "/admin/users/[userId]", "/admin/memberships", "/access");
}

/** Administrator access. Only the Website Owner can change it. */
export async function setUserRole(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return act(async () => {
    const member = await requireMember("users.roles");
    const input = { targetUserId: formData.get("userId"), requestedRole: formData.get("role"), enabled: formData.get("enabled") };
    const result = await db.transaction((tx) => setUserRoleInTransaction(tx, member.id, input));
    return result.enabled ? "Access given." : "Access removed.";
  }, "/admin/users", "/admin/users/[userId]", "/access");
}

export async function changeStatus(_: ActionResult | null, formData: FormData) {
  return act(async () => {
    const member = await requireMember("users.status"), status = text(formData, "status") === "suspended" ? "suspended" : "active";
    await setAccountStatus(member.id, text(formData, "userId"), status, formData.get("reason"));
    return status === "suspended" ? "The account is suspended and signed out." : "The account can sign in again.";
  }, "/admin/users", "/admin/users/[userId]");
}

export async function signOutMember(_: ActionResult | null, formData: FormData) {
  return act(async () => {
    await endSessions((await requireMember("users.status")).id, text(formData, "userId"));
    return "Signed out on every device.";
  }, "/admin/users/[userId]");
}

/** The link is shown to whoever made it, once. It is kept nowhere. */
export async function helpSignIn(_: PasswordLinkResult | null, formData: FormData): Promise<PasswordLinkResult> {
  let link = "";
  const result = await act(async () => {
    link = await makePasswordLink((await requireMember("users.recover")).id, text(formData, "userId"), formData.get("reason"));
    return "Give this link to them yourself, by phone or in person. It works once, for an hour, and it isn’t shown again.";
  }, "/admin/users/[userId]");
  return { ...result, link };
}

export async function deleteAdminAccount(
  formData: FormData,
): Promise<DeleteAdminAccountActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { ok: false, message: "You must be signed in." };
  }

  try {
    const result = await permanentlyDeleteAdminAccount(session.user.id, {
      targetUserId: formData.get("targetUserId"),
      confirmationText: formData.get("confirmationText"),
      reason: formData.get("reason"),
    });
    revalidatePath("/admin");
    revalidatePath("/admin/users");
    revalidatePath("/admin/content");
    revalidatePath("/access");
    revalidatePath("/chat");
    revalidatePath("/heavens");
    revalidatePath("/realms");
    return { ok: true, deletedUserId: result.deletedUserId };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error
        ? error.message
        : "The User account could not be deleted.",
    };
  }
}
