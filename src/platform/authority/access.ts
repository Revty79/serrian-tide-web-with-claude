import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { auth } from "@/lib/auth";
import { authorityOf, type Member, Refused } from "./core";
import type { Permission } from "./permissions";

// Who is asking. The rules themselves are in core.ts, which services use without a request.
export * from "./core";

/** The signed-in member, or null. Read once per request. */
export const currentMember = cache(async (): Promise<Member | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { active, ...authority } = await authorityOf(db, session.user.id);
  if (!active) return null;
  return {
    id: session.user.id, name: session.user.name, email: session.user.email,
    username: session.user.displayUsername || session.user.username || session.user.name, ...authority,
  };
});

/** For actions and endpoints: refuse with a message. */
export async function requireMember(permission?: Permission): Promise<Member> {
  const member = await currentMember();
  if (!member) throw new Refused("Sign in to continue.");
  if (permission && !member.permissions.has(permission)) throw new Refused("Your account doesn’t have permission to do this.");
  return member;
}

/** For pages: send people somewhere useful. */
export async function pageMember(permission?: Permission): Promise<Member> {
  const member = await currentMember();
  if (!member) redirect("/login");
  if (permission && !member.permissions.has(permission)) redirect(member.permissions.has("admin.enter") ? "/admin" : "/access");
  return member;
}
