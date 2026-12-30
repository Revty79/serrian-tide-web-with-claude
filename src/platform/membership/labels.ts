import type { Resource } from "@/db/platform/membership";
import { bytes } from "@/platform/ui/parts";

type Limits = { campaigns: number | null; worlds: number | null; storageBytes: number; publishing: boolean };
const count = (value: number | null, one: string, many: string) => value === null ? `Unlimited ${many}` : `${value} ${value === 1 ? one : many}`;
export const planIncludes = (plan: Limits) => [
  "Play in any Campaign", count(plan.campaigns, "Campaign of your own", "Campaigns of your own"), count(plan.worlds, "World", "Worlds"),
  plan.storageBytes ? `${bytes(plan.storageBytes)} of storage` : "No file storage", ...(plan.publishing ? ["Sell your work in the Shop"] : []),
];
export const amountOf = (resource: Resource, amount: number) => resource === "storage" ? bytes(amount) : `${amount} ${resource === "campaigns" ? amount === 1 ? "Campaign" : "Campaigns" : amount === 1 ? "World" : "Worlds"}`;
