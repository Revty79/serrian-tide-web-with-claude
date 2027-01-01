"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { putAwayTableSpellInTransaction, readSpellTableInTransaction, readyTableSpellInTransaction } from "@/features/tabletop-spells/service";
import type { NewTableSpell } from "@/features/tabletop-spells/model";
import { requireSession } from "@/lib/server-access";

// A sentence for the person at the table. Anything thrown would be hidden on a real server.
type Answer<T> = { value: T } | { problem: string };
async function answer<T>(work: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: string) => Promise<T>): Promise<Answer<T>> {
  const { user } = await requireSession();
  try { return { value: await db.transaction(tx => work(tx, user.id)) }; }
  catch (error) { return { problem: error instanceof Error && !("code" in error) && !("query" in error) ? error.message : "That didn't work. Try again." }; }
}

export async function openSpellCalculator(characterId: number) {
  return answer((tx, userId) => readSpellTableInTransaction(tx, userId, characterId));
}
export async function readyTableSpell(input: NewTableSpell) {
  const result = await answer((tx, userId) => readyTableSpellInTransaction(tx, userId, input));
  revalidatePath("/realms/tabletop");
  revalidatePath("/heavens/tabletop");
  return result;
}
export async function putAwayTableSpell(characterId: number) {
  return answer((tx, userId) => putAwayTableSpellInTransaction(tx, userId, characterId));
}
