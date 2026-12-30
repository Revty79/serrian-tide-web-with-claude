"use server";

import { redirect } from "next/navigation";
import { act, text, type ActionResult } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { answerFriend, askFriend, blockMember, openConversation, removeFriend, reportMessage, savePreference, unblockMember } from "@/platform/community/service";
import { saveStatus } from "@/platform/community/reading";
import { ChatError } from "@/features/chat/chat";
import { commonsHref } from "@/features/chat/chat-routes";

const PEOPLE = "/commons/people";
/** Chat explains refusals with its own error type. Those messages are written for people too. */
async function plainly<T>(work: Promise<T>) {
  try { return await work; } catch (error) { if (error instanceof ChatError) throw new Refused(error.message); throw error; }
}
const change = (work: (userId: string, otherId: string) => Promise<string>, form: FormData) =>
  act(async () => work((await requireMember()).id, text(form, "person", 200)), PEOPLE, "/commons");

export async function ask(_: ActionResult | null, form: FormData) { return change(askFriend, form); }
export async function answer(_: ActionResult | null, form: FormData) { return change((me, other) => answerFriend(me, other, form.get("accept") === "yes"), form); }
export async function unfriend(_: ActionResult | null, form: FormData) { return change(removeFriend, form); }
export async function block(_: ActionResult | null, form: FormData) { return change(blockMember, form); }
export async function unblock(_: ActionResult | null, form: FormData) { return change(async (me, other) => { await unblockMember(me, other); return "Unblocked."; }, form); }
export async function privacy(_: ActionResult | null, form: FormData) {
  return act(async () => {
    await savePreference((await requireMember()).id, { directMessages: text(form, "messages"), friendRequests: form.get("requests") === "on", searchable: form.get("searchable") === "on", presence: text(form, "presence"), mentions: form.get("mentions") === "on" });
    return "Your privacy choices are saved.";
  }, PEOPLE);
}
export async function status(_: ActionResult | null, form: FormData) {
  return act(async () => { await saveStatus((await requireMember()).id, text(form, "status")); return "Your status is saved."; }, PEOPLE);
}
export async function write(_: ActionResult | null, form: FormData) {
  let next = "";
  const result = await act(async () => { next = commonsHref((await plainly(openConversation((await requireMember()).id, text(form, "person", 200)))).slug); return ""; });
  if (result.ok) redirect(next);
  return result;
}
export async function report(input: { roomSlug: string; messageId: number; reason: string; block: boolean }) {
  return act(async () => plainly(reportMessage((await requireMember()).id, { roomSlug: String(input.roomSlug), messageId: Number(input.messageId), reason: String(input.reason), block: input.block === true })), PEOPLE);
}
