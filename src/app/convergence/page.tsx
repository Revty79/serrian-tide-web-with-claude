import { Directory } from "@/features/navigation/directory/dashboard";
import styles from "@/features/navigation/directory/entrance.module.css";
import { convergenceIdentity } from "@/features/convergence/foundation-service";
import { Inbox } from "@/features/tabletop-session/welcome";
import { invitations } from "@/features/tabletop-session/membership";
import { db } from "@/db";

export const metadata = { title: "Convergence | Serrian Tide", description: "Where worlds meet and legends unfold." };

const entries = [
  { key: "play", scene: "convergence", title: "I'm Here to Play", subtitle: "Player Access", href: "/convergence/play",
    description: "Choose one of your Campaigns and Characters. Join your table, review your sheet and respond to checks.",
    tip: "Choose a Campaign you belong to and a Character assigned to you." },
  { key: "god", scene: "heavens", title: "I'm Here as G.O.D.", subtitle: "G.O.D. Access", href: "/convergence/god",
    description: "Prepare a Session or run a live table for a Campaign you own.",
    tip: "G.O.D.s can prepare a Session, start an improvised adventure or return to a live table." },
  { key: "communication", scene: "commons", title: "Campaign Communication", subtitle: "Conversation", href: "/convergence/communication",
    description: "Open your Campaign channels, even between Sessions.",
    tip: "Campaign conversations stay available between Sessions." },
];

export default async function ConvergencePage() {
  const { roles, session: { user } } = await convergenceIdentity();
  const inbox = roles.includes("player") ? await db.transaction(tx => invitations(tx, user.id)) : [];
  return <Directory username={user.displayUsername || user.username || user.name} cards={entries} section={{
    title: "Convergence", subtitle: "Campaign Gameplay",
    guide: [{ title: "Convergence", content: "This is where Campaigns are played. Choose how you are joining." }],
  }}>
    <p className={styles.intro}>Where worlds meet and legends unfold.</p>
    <Inbox invitations={inbox} />
  </Directory>;
}
