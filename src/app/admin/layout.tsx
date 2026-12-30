import { AuthenticatedNavigation } from "@/app/authenticated-navigation";
import { pageMember } from "@/platform/authority/access";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const member = await pageMember("admin.enter");
  return (
    <>
      <AuthenticatedNavigation
        context="admin"
        roles={member.roles}
        username={member.username}
      />
      {children}
    </>
  );
}
