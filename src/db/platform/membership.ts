import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "../auth-schema";
import { platform } from "./schema";

const moment = (name: string) => timestamp(name, { withTimezone: true });
export type Resource = "campaigns" | "worlds" | "storage";

/** Null campaigns or worlds means unlimited. Storage is whole bytes. */
export const membershipPlan = platform.table("membership_plan", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  position: integer("position").notNull().default(0),
  campaigns: integer("campaigns"),
  worlds: integer("worlds"),
  storageBytes: bigint("storage_bytes", { mode: "number" }).notNull(),
  publishing: boolean("publishing").notNull().default(false),
  subscribable: boolean("subscribable").notNull().default(false),
  monthlyCents: integer("monthly_cents"),
  annualCents: integer("annual_cents"),
  active: boolean("active").notNull().default(true),
}, t => [
  uniqueIndex("membership_plan_name").on(sql`lower(${t.name})`),
  check("membership_plan_limits", sql`(${t.campaigns} is null or ${t.campaigns} >= 0) and (${t.worlds} is null or ${t.worlds} >= 0) and ${t.storageBytes} >= 0`),
  check("membership_plan_rates", sql`(${t.monthlyCents} is null or ${t.monthlyCents} >= 0) and (${t.annualCents} is null or ${t.annualCents} >= 0)`),
  check("membership_plan_player_kept", sql`${t.id} <> 'player' or (${t.active} and not ${t.subscribable})`),
]);

export const hostingProduct = platform.table("hosting_product", {
  resource: text("resource").$type<Resource>().primaryKey(),
  units: bigint("units", { mode: "number" }).notNull(),
  monthlyCents: integer("monthly_cents"),
  active: boolean("active").notNull().default(true),
}, t => [
  check("hosting_product_resource", sql`${t.resource} in ('campaigns','worlds','storage')`),
  check("hosting_product_units", sql`${t.units} > 0 and (${t.monthlyCents} is null or ${t.monthlyCents} >= 0)`),
]);

/** Recurring purchases. Terms below record what each subscription provides. */
export const subscription = platform.table("subscription", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  kind: text("kind").$type<"plan" | "hosting">().notNull(),
  planId: text("plan_id").references(() => membershipPlan.id, { onDelete: "restrict" }),
  resource: text("resource").$type<Resource>().references(() => hostingProduct.resource, { onDelete: "restrict" }),
  quantity: integer("quantity").notNull().default(1),
  interval: text("interval").$type<"month" | "year">().notNull(),
  status: text("status").$type<"active" | "past_due" | "ended">().notNull().default("active"),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull(),
  periodStart: moment("period_start").notNull(),
  periodEnd: moment("period_end").notNull(),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  // A plan change starts with the next period, so no part of a paid period is lost.
  nextPlanId: text("next_plan_id").references(() => membershipPlan.id, { onDelete: "restrict" }),
  nextInterval: text("next_interval").$type<"month" | "year">(),
  nextPriceCents: integer("next_price_cents"),
  provider: text("provider").notNull(),
  providerReference: text("provider_reference").notNull(),
  createdAt: moment("created_at").notNull().defaultNow(),
  endedAt: moment("ended_at"),
}, t => [
  uniqueIndex("subscription_provider_reference").on(t.provider, t.providerReference),
  uniqueIndex("subscription_one_plan").on(t.userId).where(sql`${t.kind} = 'plan' and ${t.status} <> 'ended'`),
  index("subscription_user").on(t.userId, t.createdAt),
  check("subscription_kind", sql`(${t.kind} = 'plan' and ${t.planId} is not null and ${t.resource} is null and ${t.quantity} = 1) or (${t.kind} = 'hosting' and ${t.planId} is null and ${t.resource} is not null and ${t.quantity} between 1 and 1000)`),
  check("subscription_status", sql`${t.status} in ('active','past_due','ended') and (${t.status} = 'ended') = (${t.endedAt} is not null)`),
  check("subscription_next", sql`num_nonnulls(${t.nextPlanId}, ${t.nextInterval}, ${t.nextPriceCents}) in (0, 3) and (${t.nextPlanId} is null or ${t.kind} = 'plan')`),
  check("subscription_period", sql`${t.periodEnd} > ${t.periodStart} and ${t.interval} in ('month','year')`),
]);

/** Paid or granted access above the free Player plan. Everyone keeps Player. */
export const membershipTerm = platform.table("membership_term", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  planId: text("plan_id").notNull().references(() => membershipPlan.id, { onDelete: "restrict" }),
  source: text("source").$type<"complimentary" | "lifetime" | "subscription">().notNull(),
  subscriptionId: uuid("subscription_id").references(() => subscription.id, { onDelete: "restrict" }),
  startsAt: moment("starts_at").notNull().defaultNow(),
  endsAt: moment("ends_at"),
  closedAt: moment("closed_at"),
  grantedBy: text("granted_by").references(() => user.id, { onDelete: "set null" }),
  reason: text("reason").notNull(),
}, t => [
  uniqueIndex("membership_term_subscription").on(t.subscriptionId),
  index("membership_term_user").on(t.userId, t.startsAt),
  check("membership_term_source", sql`${t.source} in ('complimentary','lifetime','subscription') and (${t.source} = 'subscription') = (${t.subscriptionId} is not null)`),
  check("membership_term_dates", sql`${t.endsAt} is null or ${t.endsAt} > ${t.startsAt}`),
]);

/** Extra Campaigns, Worlds or storage, from a grant or a hosting subscription. */
export const allowance = platform.table("allowance", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  resource: text("resource").$type<Resource>().notNull(),
  amount: bigint("amount", { mode: "number" }).notNull(),
  source: text("source").$type<"complimentary" | "correction" | "subscription">().notNull(),
  subscriptionId: uuid("subscription_id").references(() => subscription.id, { onDelete: "restrict" }),
  startsAt: moment("starts_at").notNull().defaultNow(),
  endsAt: moment("ends_at"),
  closedAt: moment("closed_at"),
  grantedBy: text("granted_by").references(() => user.id, { onDelete: "set null" }),
  reason: text("reason").notNull(),
}, t => [
  uniqueIndex("allowance_subscription").on(t.subscriptionId),
  index("allowance_user").on(t.userId, t.resource),
  check("allowance_resource", sql`${t.resource} in ('campaigns','worlds','storage') and ${t.amount} > 0`),
  check("allowance_source", sql`${t.source} in ('complimentary','correction','subscription') and (${t.source} = 'subscription') = (${t.subscriptionId} is not null)`),
]);
