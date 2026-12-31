import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ChatError } from "@/features/chat/chat";
import { requireSession } from "@/lib/server-access";

import { ChatWorkspace } from "@/app/chat/chat-workspace";
import { getChatWorkspaceBootstrap, listAccessibleChatRooms } from "@/features/chat/chat-service";
import { chatHomeHref } from "@/features/chat/chat-home";
import { currentPulse } from "@/platform/community/reading";
import { readPeople } from "@/platform/community/people";
import { readyRooms } from "@/platform/community/rooms";
import { peopleTab } from "@/platform/community/pulse";
import { loadChatHistory } from "@/features/chat/chat-service";

export const metadata: Metadata = {
  title: "The Commons | Serrian Tide",
  description: "Connect with the Serrian Tide community.",
};

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string | string[]; post?: string | string[]; show?: string | string[]; find?: string | string[] }>;
}) {
  const session = await requireSession().catch(() => redirect("/login"));
  const query = await searchParams;
  const requestedRoomSlug = typeof query.room === "string" ? query.room : null;

  const requestedPost = typeof query.post === "string" && /^[1-9]\d{0,8}$/.test(query.post) ? Number(query.post) : null;
  const find = typeof query.find === "string" ? query.find : "";

  let bootstrap;
  try {
    await readyRooms();
    const directory = await listAccessibleChatRooms(session.user.id);
    const campaignRoom = directory.campaignRooms.find((room) => room.slug === requestedRoomSlug);
    if (campaignRoom) redirect(chatHomeHref({ kind: "campaign", campaignId: campaignRoom.campaignId }, campaignRoom.slug));
    bootstrap = await getChatWorkspaceBootstrap(session.user.id, requestedRoomSlug, { kind: "commons" });
    // A post that was removed or never existed opens its topic instead.
    if (requestedPost && bootstrap.selectedRoomSlug === requestedRoomSlug && requestedRoomSlug) bootstrap.history = await loadChatHistory(session.user.id, { roomSlug: requestedRoomSlug, post: requestedPost }).catch(() => bootstrap!.history);
  } catch (error) {
    if (error instanceof ChatError && (
      error.code === "AUTH_REQUIRED" || error.code === "ACCESS_DENIED"
    )) redirect("/access");
    throw error;
  }

  const [pulse, people] = await Promise.all([currentPulse(session.user.id), readPeople(session.user.id, find)]);
  return <ChatWorkspace initialBootstrap={bootstrap} initialPulse={pulse} home={{ kind: "commons" }} commons={{ people, find, tab: peopleTab(query.show) }} />;
}
