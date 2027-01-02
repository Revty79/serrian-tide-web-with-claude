"use server";

import { act, text, type ActionResult } from "@/platform/action";
import { requireMember } from "@/platform/authority/access";
import { removeBackup, settleTransferConflict, startTransfer } from "@/platform/transfer/service";
import type { Picks, TransferCommand } from "@/platform/transfer/model";

export async function beginTransfer(command: TransferCommand, options: { source?: string; owner?: string; leaveBehind?: boolean; run?: string; folder?: string; confirmation?: string; picks?: Picks }): Promise<{ token?: string; message?: string }> {
  let token = "";
  const result = await act(async () => {
    const member = await requireMember("transfer.run");
    if (!["rehearse", "review", "choose", "replace", "update", "compare", "files", "undo"].includes(command)) throw new Error("Unknown transfer command.");
    token = (await startTransfer(member.id, command, options)).token;
    return "Started.";
  });
  return result.ok ? { token } : { message: result.message };
}

export async function remove(_: ActionResult | null, form: FormData) {
  return act(async () => {
    const member = await requireMember("transfer.run"), name = text(form, "name");
    await removeBackup(member, name);
    return `${name} was removed.`;
  }, "/admin/transfer");
}

export async function settle(_: ActionResult | null, form: FormData) {
  return act(async () => {
    await requireMember("transfer.run");
    const keep = text(form, "keep");
    await settleTransferConflict(text(form, "run"), Number(form.get("position")), keep === "theirs" ? "theirs" : "ours");
    return keep === "theirs" ? "The next update will bring the original site’s version." : "This site’s version stays.";
  }, "/admin/transfer");
}
