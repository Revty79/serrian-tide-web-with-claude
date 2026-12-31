/** What The Commons shows beside each conversation. Shared by the server and the page. */
export type Presence = "online" | "away" | "busy";
/** `about`, `position` and `board` describe a shared room, `partner` is the other person's ID in a private one. */
export type RoomState = { unread: number; muted: boolean; hidden: boolean; staffOnly: boolean; presence: Presence | null; about: string; position: number; board: boolean; partner: string | null };
export type Pulse = { rooms: Record<string, RoomState>; notices: number; requests: number; quiet: boolean };
/** What this site adds to a message. A quote whose text is null can no longer be shown. */
export type MessageExtra = { username: string | null; editedAt: string | null; post: number | null; title: string | null; reply: { id: number | null; author: string | null; text: string | null } | null };
export type Relation = "self" | "friend" | "received" | "sent" | "none";
/** `name` is the username everyone sees in chat. `called` is the Display Name they chose, when it says something else. */
export type Person = { id: string; username: string | null; name: string; called: string | null; presence: Presence | null; relation: Relation };
export type PersonCard = Person & { bio: string; badge: string | null; portrait: number | null; blocked: boolean; talking: boolean; canMessage: boolean; canAsk: boolean };
export type Notice = {
  id: number; kind: "mention" | "reply" | "friend-request" | "friend-accepted" | "message-removed" | "posting-paused"; actor: string | null; detail: string; createdAt: string; unread: boolean;
  room: { slug: string; name: string; campaignId: number | null } | null; messageId: number | null; post: number | null; content: string | null;
};
export type Choices = { directMessages: "everyone" | "friends" | "nobody"; presence: "everyone" | "friends" | "nobody"; friendRequests: boolean; searchable: boolean; mentions: boolean; status: Presence | "invisible" };
export type People = { members: Person[]; more: boolean; known: Person[]; blocked: { id: string; name: string }[]; notices: Notice[]; choices: Choices };
export type FoundMessage = { id: number; author: string; content: string; createdAt: string; post: number | null; title: string | null };
/** A post on the board as its list shows it. `last` is the newest message in it, which is the post itself until someone replies. */
export type BoardPost = { id: number; title: string; excerpt: string; author: string; username: string | null; createdAt: string; replies: number; last: { id: number; author: string; at: string }; unread: boolean };
export type OpenPost = { id: number; title: string; open: boolean };
export const TITLE_LIMIT = 120;
export const PEOPLE_TABS = ["Members", "Friends", "Notices", "Privacy"] as const;
export type PeopleTab = (typeof PEOPLE_TABS)[number];
/** The part of the People panel an address asks for, as in /commons?show=notices. */
export const peopleTab = (value: unknown) => PEOPLE_TABS.find(tab => tab.toLowerCase() === value) ?? null;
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
