import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { chatHomeHref } from "@/features/chat/chat-home";
import { pageMember } from "@/platform/authority/access";
import { type Notice, noticesOf } from "@/platform/community/reading";
import { MessageText, NoticesSeen } from "@/platform/ui/commons-extras";
import { Badge, day, Empty, Page, Panel, styles } from "@/platform/ui/parts";

export const metadata: Metadata = { title: "Notices | Serrian Tide" };

function words({ kind, actor, room, detail }: Notice) {
  if (kind === "mention") return `${actor} mentioned you${room ? ` in ${room.name}` : ""}.`;
  if (kind === "friend-request") return `${actor} wants to be friends.`;
  if (kind === "friend-accepted") return `You and ${actor} are now friends.`;
  const reason = detail ? ` Reason: ${detail}` : "";
  return kind === "message-removed" ? `A moderator removed one of your messages${room ? ` in ${room.name}` : ""}.${reason}` : `Your posting in The Commons was paused.${reason}`;
}

export default async function NoticesPage() {
  const member = await pageMember();
  if (!member.roles.length) redirect("/access");
  const notices = await noticesOf(member.id);
  return <Page title="Notices" eyebrow="The Commons" scene="commons" intro="Mentions, friend requests and word from the moderators."
    steps={[{ title: "Notices", content: "Everything meant for you is listed here, newest first. Open a mention to go to its conversation." }]}>
    <NoticesSeen />
    <Panel title="Your notices">{notices.length ? <ul className={styles.lines}>{notices.map(notice => <li key={notice.id}>
      <span><span className={styles.strong}>{words(notice)}</span> {notice.unread && <Badge tone="gold">New</Badge>} <span className={styles.quiet}>{day(notice.createdAt)}</span>
        {notice.kind === "mention" && notice.content && <small><MessageText>{notice.content.length > 200 ? notice.content.slice(0, 200) + "…" : notice.content}</MessageText></small>}</span>
      {notice.kind === "mention" && notice.room && <Link className={`${styles.button} ${styles.small}`} href={chatHomeHref(notice.room.campaignId ? { kind: "campaign", campaignId: notice.room.campaignId } : { kind: "commons" }, notice.room.slug)}>Open</Link>}
      {notice.kind.startsWith("friend") && <Link className={`${styles.button} ${styles.small}`} href="/commons/people">Friends</Link>}
    </li>)}</ul> : <Empty>Nothing yet. You’ll see it here when someone mentions you or wants to be friends.</Empty>}</Panel>
  </Page>;
}
