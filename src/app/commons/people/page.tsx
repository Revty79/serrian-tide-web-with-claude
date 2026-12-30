import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ComponentProps } from "react";
import { pageMember } from "@/platform/authority/access";
import { type Card, cardsOf } from "@/platform/community/profile";
import { presenceOf, statusOf } from "@/platform/community/reading";
import type { Presence } from "@/platform/community/pulse";
import { findPeople, peopleOf } from "@/platform/community/service";
import { ActionForm, Submit } from "@/platform/ui/action-form";
import { PresenceDot } from "@/platform/ui/commons-extras";
import { Badge, day, Empty, Page, Panel, Portrait, styles } from "@/platform/ui/parts";
import { answer, ask, block, privacy, status, unblock, unfriend, write } from "../actions";

export const metadata: Metadata = { title: "Friends & Privacy | Serrian Tide" };

type Do = ComponentProps<typeof ActionForm>["action"];
function Act({ action, person, label, tone, confirm, extra }: { action: Do; person: string; label: string; tone?: "primary" | "danger"; confirm?: string; extra?: [string, string] }) {
  return <ActionForm action={action} className={styles.row}><input type="hidden" name="person" value={person} />{extra && <input type="hidden" name={extra[0]} value={extra[1]} />}<Submit small tone={tone} confirm={confirm}>{label}</Submit></ActionForm>;
}

function Person({ id, name, card, note, presence }: { id: string; name: string; card?: Card; note?: string; presence?: Presence }) {
  return <span className={styles.person}><Portrait id={id} name={name} version={card?.portrait ?? null} /><span><PresenceDot presence={presence} /><span className={styles.strong}>{name}</span> {card?.badge && <Badge tone="gold">{card.badge}</Badge>} {note && <span className={styles.quiet}>{note}</span>}{card?.bio && <small>{card.bio}</small>}</span></span>;
}

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ find?: string }> }) {
  const member = await pageMember();
  if (!member.roles.length) redirect("/access");
  const find = String((await searchParams).find ?? "").trim();
  const [people, found, myStatus] = await Promise.all([peopleOf(member.id), findPeople(member.id, find), statusOf(member.id)]);
  const known = new Map([...people.friends.map(row => [row.id, "Friend"] as const), ...people.sent.map(row => [row.id, "Request sent"] as const), ...people.received.map(row => [row.id, "Asked you"] as const)]);
  const { preference } = people, cards = await cardsOf([...new Set([...found, ...people.friends, ...people.received, ...people.sent].map(row => row.id))]);
  const online = await presenceOf(member.id, people.friends.map(row => row.id));
  return <Page title="Friends & Privacy" eyebrow="The Commons" scene="commons" intro="Keep up with the people you play with, and choose who can reach you."
    steps={[{ title: "Friends & Privacy", content: "Find people by name, answer friend requests, and choose who can write to you or find you." }]}>
    <div className={styles.columns}>
      <div className={styles.stack}>
        <Panel title="Find people">
          <form className={styles.toolbar}><label className={styles.field}>Name or username<input type="search" name="find" defaultValue={find} minLength={2} maxLength={100} placeholder="At least two letters" /></label><button type="submit" className={styles.button}>Search</button></form>
          {find.length >= 2 && (found.length ? <ul className={styles.lines}>{found.map(row => <li key={row.id}><Person {...row} card={cards.get(row.id)} />
            <span className={styles.row}>{known.has(row.id) ? <span className={styles.quiet}>{known.get(row.id)}</span> : <Act action={ask} person={row.id} label="Add friend" tone="primary" />}<Act action={write} person={row.id} label="Message" /><Act action={block} person={row.id} label="Block" confirm="Block them?" /></span></li>)}</ul>
            : <Empty>Nobody matches, or they chose not to be found.</Empty>)}
        </Panel>
        {people.received.length > 0 && <Panel title="Friend requests"><ul className={styles.lines}>{people.received.map(row => <li key={row.id}><Person id={row.id} name={row.name} card={cards.get(row.id)} />
          <span className={styles.row}><Act action={answer} person={row.id} label="Accept" tone="primary" extra={["accept", "yes"]} /><Act action={answer} person={row.id} label="Decline" extra={["accept", "no"]} /></span></li>)}</ul></Panel>}
        <Panel title="Friends">{people.friends.length ? <ul className={styles.lines}>{people.friends.map(row => <li key={row.id}><Person id={row.id} name={row.name} card={cards.get(row.id)} note={`since ${day(row.acceptedAt)}`} presence={online.get(row.id)} />
          <span className={styles.row}><Act action={write} person={row.id} label="Message" /><Act action={unfriend} person={row.id} label="Remove" confirm="Remove this friend?" /><Act action={block} person={row.id} label="Block" confirm="Block them?" /></span></li>)}</ul> : <Empty>No friends added yet. Search for someone you play with.</Empty>}</Panel>
        {people.sent.length > 0 && <Panel title="Waiting for an answer"><ul className={styles.lines}>{people.sent.map(row => <li key={row.id}><Person id={row.id} name={row.name} card={cards.get(row.id)} /><Act action={unfriend} person={row.id} label="Withdraw" /></li>)}</ul></Panel>}
      </div>
      <div className={styles.stack}>
        <Panel title="Your status">
          <ActionForm action={status} className={styles.toolbar}>
            <label className={styles.field}>Show me as<select name="status" defaultValue={myStatus}><option value="online">Online</option><option value="away">Away</option><option value="busy">Do not disturb</option><option value="invisible">Invisible</option></select></label><Submit>Save status</Submit>
          </ActionForm>
          <p className={styles.quiet}>Shown while you have a conversation open. Do not disturb also turns off your new-message counts.</p>
        </Panel>
        <Panel title="Privacy" note="Campaign rooms are separate. Everyone at your table can always talk there.">
          <ActionForm action={privacy}>
            <label className={styles.field}>Who can start a conversation with you<select name="messages" defaultValue={preference.directMessages}><option value="everyone">Everyone</option><option value="friends">Friends only</option><option value="nobody">Nobody</option></select><small>Conversations you already have stay open.</small></label>
            <label className={styles.field}>Who can see when you’re online<select name="presence" defaultValue={preference.presence}><option value="everyone">Everyone</option><option value="friends">Friends only</option><option value="nobody">Nobody</option></select></label>
            <div><label className={styles.check}><input type="checkbox" name="requests" defaultChecked={preference.friendRequests} /><span>Let people send friend requests</span></label>
              <label className={styles.check}><input type="checkbox" name="searchable" defaultChecked={preference.searchable} /><span>Let people find you by name<small>Friends can always find you.</small></span></label>
              <label className={styles.check}><input type="checkbox" name="mentions" defaultChecked={preference.mentions} /><span>Tell me when someone mentions me<small>With @ and your username, in rooms you can read.</small></span></label></div>
            <div><Submit tone="primary">Save choices</Submit></div>
          </ActionForm>
        </Panel>
        <Panel title="Blocked" note="You don’t see their messages in shared rooms, and neither of you can write to the other. They aren’t told.">{people.blocked.length ? <ul className={styles.lines}>{people.blocked.map(row => <li key={row.id}><span className={styles.strong}>{row.name}</span><Act action={unblock} person={row.id} label="Unblock" /></li>)}</ul> : <Empty>Nobody is blocked.</Empty>}</Panel>
      </div>
    </div>
  </Page>;
}
