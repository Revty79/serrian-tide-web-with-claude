import { AuthenticatedNavigation } from "@/app/authenticated-navigation";
import { pageMember } from "@/platform/authority/access";

export default async function CommonsLayout({ children }: { children: React.ReactNode }) {
  const member = await pageMember();
  return <><AuthenticatedNavigation context="commons" roles={member.roles} username={member.username} />{children}</>;
}
