"use server";

import { act, text, type ActionResult } from "@/platform/action";
import { Refused, requireMember } from "@/platform/authority/access";
import { personCard, readPeople } from "@/platform/community/people";
import type { People, PersonCard } from "@/platform/community/pulse";
import { readNotices, saveStatus } from "@/platform/community/reading";
import { answerFriend, askFriend, blockMember, removeFriend, reportMember, reportMessage, savePreference, unblockMember } from "@/platform/community/service";
import { ChatError } from "@/features/chat/chat";

/** Chat explains refusals with its own error type. Those messages are written for people too. */
async function plainly<T>(work: Promise<T>) {
  try { return await work; } catch (error) { if (error instanceof ChatError) throw new Refused(error.message); throw error; }
}
async function reader() {
  const member = await requireMember();
  if (!member.roles.length) throw new Refused("The Commons opens once your account has a role.");
  return member.id;
}

const changes = {
  ask: askFriend, block: blockMember, remove: removeFriend,
  accept: (me: string, other: string) => answerFriend(me, other, true), decline: (me: string, other: string) => answerFriend(me, other, false),
  unblock: async (me: string, other: string) => { await unblockMember(me, other); return "Unblocked."; },
};
export type PersonChange = keyof typeof changes;
export async function changePerson(change: PersonChange, personId: string): Promise<ActionResult> {
  return act(async () => {
    if (!Object.hasOwn(changes, change)) throw new Refused("That can’t be done.");
    return changes[change](await reader(), String(personId).slice(0, 200));
  });
}
export async function loadPeople(find: string): Promise<People | null> {
  return readPeople(await reader(), String(find)).catch(() => null);
}
export async function loadPerson(who: string): Promise<{ card: PersonCard } | { problem: string }> {
  let card: PersonCard | null = null;
  const result = await act(async () => { card = await personCard(await reader(), String(who).slice(0, 200)); return ""; });
  return card ? { card } : { problem: result.message };
}
export async function saveChoices(form: FormData): Promise<ActionResult> {
  return act(async () => {
    const me = await reader();
    await savePreference(me, { directMessages: text(form, "messages"), presence: text(form, "presence"), friendRequests: form.get("requests") === "on", searchable: form.get("searchable") === "on", mentions: form.get("mentions") === "on" });
    await saveStatus(me, text(form, "status"));
    return "Your choices are saved.";
  });
}
export async function markNotices(noticeId?: number): Promise<ActionResult> {
  return act(async () => { await readNotices(await reader(), noticeId === undefined ? undefined : Number(noticeId)); return ""; });
}
export async function report(input: { roomSlug: string; messageId: number; reason: string; block: boolean }) {
  return act(async () => plainly(reportMessage(await reader(), { roomSlug: String(input.roomSlug), messageId: Number(input.messageId), reason: String(input.reason), block: input.block === true })));
}
export async function reportPerson(personId: string, reason: string) {
  return act(async () => reportMember(await reader(), String(personId).slice(0, 200), String(reason)));
}
