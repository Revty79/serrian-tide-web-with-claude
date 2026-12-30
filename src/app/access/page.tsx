import { Dashboard } from "@/features/navigation/directory/dashboard";
import { getAccessDestinationCards } from "@/features/navigation/access-directory";
import { hasWorldsInvitationAccess } from "@/features/worlds/world-collaboration-service";
import { pageMember } from "@/platform/authority/access";
import { motionOf } from "@/platform/community/profile";
import { Motion } from "@/platform/ui/motion";

export default async function AccessPage() {
  const member = await pageMember();
  const creator = member.roles.includes("god") || member.roles.includes("admin");
  const cards = getAccessDestinationCards(
    member.roles,
    creator ? false : await hasWorldsInvitationAccess(member.id),
    member.permissions.has("admin.enter"),
  );
  return <><Motion choice={await motionOf(member.id)} /><Dashboard username={member.name} cards={cards} /></>;
}
