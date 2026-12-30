"use server";

import { authenticatedChatAction } from "@/features/chat/chat-action";
import type { ChatHome } from "@/features/chat/chat-home";
import { requireMember } from "@/platform/authority/access";
import { changeConversation, pulse, readNotices, searchMessages } from "@/platform/community/reading";

export async function pulseAction(home: ChatHome, read: { roomSlug: string; messageId: number } | null) {
  return authenticatedChatAction(userId => pulse(userId, home, read && { roomSlug: String(read.roomSlug), messageId: Number(read.messageId) }));
}
export async function changeConversationAction(home: ChatHome, input: { roomSlug: string; muted?: boolean; hidden?: boolean }) {
  return authenticatedChatAction(userId => changeConversation(userId, home, input));
}
export async function searchMessagesAction(home: ChatHome, input: { roomSlug: string; search: string }) {
  return authenticatedChatAction(userId => searchMessages(userId, home, input));
}
export async function readNoticesAction() {
  await readNotices((await requireMember()).id);
}
