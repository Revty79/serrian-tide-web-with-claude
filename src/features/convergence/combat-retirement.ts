import "server-only";
import { requireSession } from "@/lib/server-access";
import { fightOnlyMessage } from "./retirement";

/** No feature flag or role exception can resume the retained execution engine. */
export async function requireCombatUnavailable(): Promise<never> {
  await requireSession();
  throw new Error(fightOnlyMessage);
}
