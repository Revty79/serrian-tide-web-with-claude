"use server";

import { authenticatedChatAction } from "@/features/chat/chat-action";
import type { ChatHome } from "@/features/chat/chat-home";
import { listPosts } from "@/platform/community/board";
import { changeConversation, pulse, searchMessages } from "@/platform/community/reading";
import { editMessage } from "@/platform/community/service";

export async function pulseAction(home: ChatHome, read: { roomSlug: string; messageId: number; post: number | null } | null) {
  return authenticatedChatAction(userId => pulse(userId, home, read && { roomSlug: String(read.roomSlug), messageId: Number(read.messageId), post: read.post === null ? null : Number(read.post) }));
}
export async function changeConversationAction(home: ChatHome, input: { roomSlug: string; muted?: boolean; hidden?: boolean }) {
  return authenticatedChatAction(userId => changeConversation(userId, home, input));
}
export async function searchMessagesAction(home: ChatHome, input: { roomSlug: string; search: string; post: number | null }) {
  return authenticatedChatAction(userId => searchMessages(userId, home, input));
}
export async function editMessageAction(home: ChatHome, input: { roomSlug: string; messageId: number; content: string; title?: string }) {
  return authenticatedChatAction(userId => editMessage(userId, home, input));
}
export async function listPostsAction(input: { roomSlug: string; before?: number | null }) {
  return authenticatedChatAction(userId => listPosts(userId, input));
}
