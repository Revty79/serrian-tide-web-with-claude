"use server";

import { db } from "@/db";
import { act } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { recordEvent } from "@/platform/authority/history";
import { backUpNow } from "@/platform/system/service";

export async function startBackup() {
  return act(async () => {
    const member = await requireMember("admin.enter");
    if (!member.roles.includes("admin")) throw new Refused("Only administrators can back up the site.");
    const name = await backUpNow();
    await recordEvent(db, { actorId: member.id, action: "system.backup-created", subject: name });
    return "The backup is complete.";
  }, "/admin/system");
}
