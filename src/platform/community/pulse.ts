/** What The Commons shows beside each conversation. Shared by the server and the page. */
export type Presence = "online" | "away" | "busy";
export type RoomState = { unread: number; muted: boolean; hidden: boolean; staffOnly: boolean; presence: Presence | null };
export type Pulse = { rooms: Record<string, RoomState>; notices: number; quiet: boolean };
export type FoundMessage = { id: number; author: string; content: string; createdAt: string };
export const UNREAD_LIMIT = 99;
export const PRESENCE_LABELS: Record<Presence, string> = { online: "Online", away: "Away", busy: "Do not disturb" };

/** Usernames hold letters, digits, dots and underscores. A dot at the end belongs to the sentence. */
const MENTION = /(^|[^\w.@])@([a-z0-9_](?:[\w.]{0,28}\w)?)/gi;
export const mentionedNames = (content: string) => [...new Set([...content.matchAll(MENTION)].map(match => match[2].toLowerCase()))].slice(0, 10);
/** The text cut into plain parts and mentions, in order. */
export function splitMentions(content: string) {
  const parts: { text: string; mention: boolean }[] = [];
  let from = 0;
  for (const match of content.matchAll(MENTION)) {
    const start = match.index + match[1].length;
    if (start > from) parts.push({ text: content.slice(from, start), mention: false });
    from = match.index + match[0].length;
    parts.push({ text: content.slice(start, from), mention: true });
  }
  if (from < content.length) parts.push({ text: content.slice(from), mention: false });
  return parts;
}
