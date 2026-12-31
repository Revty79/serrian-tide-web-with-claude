import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { db } from "@/db";
import { userRole } from "@/db/authorization-schema";
import { auth } from "@/lib/auth";
import { Refused } from "@/platform/authority/access";
import { requireRoom } from "@/platform/membership/service";

import { getCampaignCreationReferenceData } from "../actions";
import { CampaignCreateForm } from "./campaign-create-form";

export default async function NewCampaignPage({ searchParams }: { searchParams: Promise<{ world?: string | string[] }> }) {
  const { world } = await searchParams;
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const godAccess = await db
    .select({
      role: userRole.role,
    })
    .from(userRole)
    .where(
      and(
        eq(userRole.userId, session.user.id),
        eq(userRole.role, "god"),
      ),
    )
    .limit(1);

  if (godAccess.length === 0) {
    redirect("/access");
  }

  const references = await getCampaignCreationReferenceData();

  // Say so before a long form is filled in, not after.
  const full = await db.transaction((tx) => requireRoom(tx, session.user.id, "campaigns")).then(() => "", (error) => { if (error instanceof Refused) return error.message; throw error; });

  return (
    <main className="relative z-10 px-5 pb-12 pt-3">
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-4">
          <h1 className="font-sans text-3xl font-medium tracking-tight text-slate-100">Create Campaign</h1>
          <p className="mt-1 text-sm text-slate-400">You will own this Campaign and run it as its G.O.D.</p>
        </header>

        {full && (
          <p role="status" className="mb-6 rounded-2xl border border-amber-300/30 bg-amber-300/10 px-5 py-4 text-sm text-amber-100">
            {full} <Link className="underline" href="/profile/membership">Open Membership</Link>
          </p>
        )}

        <CampaignCreateForm key={session.user.id} initialWorldId={typeof world === "string" ? world : undefined} actorId={session.user.id} references={references} />
      </div>
    </main>
  );
}
