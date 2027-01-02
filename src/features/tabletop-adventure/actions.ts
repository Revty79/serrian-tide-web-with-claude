"use server";

import { requireSession } from "@/lib/server-access";
import { told } from "@/features/tabletop-session/refusal";
import { adventureCommand } from "./service";

export async function adventureAction(request: unknown) {
  const { user } = await requireSession();
  try { return await adventureCommand(user.id, request); }
  catch (error) { return { kind: "error" as const, message: told(error, "That didn't work, and nothing was changed. Try again.") }; }
}
