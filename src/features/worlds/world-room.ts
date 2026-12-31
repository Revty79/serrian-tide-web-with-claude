import "server-only";
import type { Resource } from "@/db/membership-schema";
import { Refused } from "@/platform/authority/core";
import { requireRoom } from "@/platform/membership/service";
import type { WorldTransaction } from "./world-access-service";
import { WorldError } from "./world-errors";

/** What the member's plan leaves room for, in the form the World and artwork screens show. */
export async function requireWorldRoom(tx: WorldTransaction, userId: string, resource: Resource, adding = 1) {
  try { await requireRoom(tx, userId, resource, adding); } catch (error) { if (error instanceof Refused) throw new WorldError(error.message, 409); throw error; }
}
