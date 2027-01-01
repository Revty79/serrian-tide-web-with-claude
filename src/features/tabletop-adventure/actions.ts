"use server";

import { requireSession } from "@/lib/server-access";
import { Refusal } from "@/features/tabletop-session/authority";
import { adventureCommand } from "./service";

export async function adventureAction(request: unknown) {
  const { user } = await requireSession();
  try { return await adventureCommand(user.id, request); }
  catch (error) {
    if (!(error instanceof Refusal)) console.error(error);
    return { kind: "error" as const, message: error instanceof Refusal ? error.message : "That didn't work, and nothing was changed. Try again." };
  }
}
