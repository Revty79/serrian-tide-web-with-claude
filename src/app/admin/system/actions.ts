"use server";

import { db } from "@/db";
import { act, type ActionResult } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { recordEvent } from "@/platform/authority/history";
import { publishLibraries } from "@/platform/system/libraries";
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

export async function markOfficial(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const marked = await publishLibraries(await requireMember("admin.enter"), { items: form.get("items") === "on", later: form.get("later") === "on" });
    return marked ? `${marked.toLocaleString("en-US")} official records are now visible to everyone who can use the libraries.` : "Everything was already marked.";
  }, "/admin/system", "/admin");
}
