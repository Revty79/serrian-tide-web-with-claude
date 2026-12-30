"use server";

import { act } from "@/platform/action";
import { requireMember } from "@/platform/authority/access";
import { claimOwnership } from "@/platform/authority/accounts";

export async function claimWebsite() {
  return act(async () => {
    await claimOwnership((await requireMember("admin.enter")).id);
    return "You are now the Website Owner.";
  }, "/admin");
}
