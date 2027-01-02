import type { Resource } from "@/db/membership-schema";

const plans: Record<string, string> = { player: "realms", god: "heavens", creator: "office-artwork", ascendant: "office-roles" };
/** The moving picture on a plan, and on what can be added to one. */
export const planScene = (plan: string) => plans[plan] ?? "office-memberships";
export const resourceScene: Record<Resource, string> = { campaigns: "office-campaigns", worlds: "worlds", storage: "office-migration" };
