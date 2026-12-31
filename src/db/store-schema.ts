import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, type AnyPgColumn, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import { creature } from "./creature-schema";
import { derivedAbility } from "./derived-ability-schema";
import { item } from "./item-schema";
import { subscription } from "./membership-schema";
import { race } from "./race-schema";
import { skill } from "./skill-schema";

const moment = (name: string) => timestamp(name, { withTimezone: true });

export const PRODUCT_STATUSES = ["draft", "in-review", "changes-requested", "published", "suspended", "retired"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** The kinds of library record a creator can sell or give away. */
export type RecordKind = "race" | "creature" | "skill" | "derivedAbility" | "item";
/** What a customer receives. Resolved again on the server when it is delivered. */
export type Deliverable =
  | { type: "record"; kind: RecordKind; recordId: number }
  | { type: "world"; worldId: string }
  | { type: "artwork"; collectionId: string; version: number }
  | { type: "file"; fileId: string }
  | { type: "product"; productId: string };

/** What a customer sees. Reviewed together with the contents, then copied to the product. */
export type Listing = { title: string; summary: string; description: string; categoryId: string; scene: string; coverFileId: string | null };

export const productCategory = pgTable("product_category", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const product = pgTable("product", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  sellerId: text("seller_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  official: boolean("official").notNull().default(false),
  categoryId: text("category_id").notNull().references(() => productCategory.id, { onDelete: "restrict" }),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  description: text("description").notNull().default(""),
  scene: text("scene").notNull().default("shop"),
  coverFileId: uuid("cover_file_id").references((): AnyPgColumn => productFile.id, { onDelete: "restrict" }),
  // Null until someone sets it. A product without a price cannot be published.
  priceCents: integer("price_cents"),
  status: text("status").$type<ProductStatus>().notNull().default("draft"),
  reviewNote: text("review_note").notNull().default(""),
  liveVersionId: uuid("live_version_id").references((): AnyPgColumn => productVersion.id, { onDelete: "restrict" }),
  revision: integer("revision").notNull().default(1),
  createdAt: moment("created_at").notNull().defaultNow(),
  updatedAt: moment("updated_at").notNull().defaultNow(),
}, t => [
  index("product_listing").on(t.status, t.categoryId),
  index("product_seller").on(t.sellerId),
  check("product_slug_valid", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(${t.slug}) <= 80`),
  check("product_title_length", sql`length(btrim(${t.title})) between 1 and 120`),
  check("product_price", sql`${t.priceCents} is null or ${t.priceCents} >= 0`),
  check("product_status", sql`${t.status} in ('draft','in-review','changes-requested','published','suspended','retired')`),
  check("product_live", sql`${t.status} <> 'published' or (${t.liveVersionId} is not null and ${t.priceCents} is not null)`),
]);

export const productFile = pgTable("product_file", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  productId: uuid("product_id").notNull().references(() => product.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  mediaType: text("media_type").notNull(),
  bytes: bigint("bytes", { mode: "number" }).notNull(),
  sha256: text("sha256").notNull(),
  createdAt: moment("created_at").notNull().defaultNow(),
}, t => [index("product_file_product").on(t.productId), check("product_file_hash", sql`${t.sha256} ~ '^[a-f0-9]{64}$' and ${t.bytes} > 0`)]);

/**
 * Contents and listing are reviewed as one version. Editable while a draft, fixed once
 * submitted. Customers keep every approved version from the one they bought onward.
 */
export const productVersion = pgTable("product_version", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => product.id, { onDelete: "restrict" }),
  number: integer("number").notNull(),
  notes: text("notes").notNull().default(""),
  contents: jsonb("contents").$type<Deliverable[]>().notNull(),
  listing: jsonb("listing").$type<Listing>().notNull(),
  status: text("status").$type<"draft" | "in-review" | "approved" | "returned">().notNull().default("draft"),
  reviewNote: text("review_note").notNull().default(""),
  decidedBy: text("decided_by").references(() => user.id, { onDelete: "set null" }),
  decidedAt: moment("decided_at"),
  submittedAt: moment("submitted_at"),
  createdBy: text("created_by").notNull().references(() => user.id, { onDelete: "restrict" }),
  createdAt: moment("created_at").notNull().defaultNow(),
}, t => [
  uniqueIndex("product_version_number").on(t.productId, t.number),
  uniqueIndex("product_version_open").on(t.productId).where(sql`${t.status} in ('draft','in-review','returned')`),
  index("product_version_review").on(t.submittedAt).where(sql`${t.status} = 'in-review'`),
  check("product_version_contents", sql`jsonb_typeof(${t.contents}) = 'array' and jsonb_array_length(${t.contents}) <= 500 and (${t.status} in ('draft','returned') or jsonb_array_length(${t.contents}) >= 1)`),
  check("product_version_status", sql`${t.status} in ('draft','in-review','approved','returned')`),
]);

export const promotion = pgTable("promotion", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  // With a code the customer enters it. Without one the discount applies automatically.
  code: text("code"),
  percent: integer("percent").notNull(),
  productId: uuid("product_id").references(() => product.id, { onDelete: "restrict" }),
  startsAt: moment("starts_at").notNull(),
  endsAt: moment("ends_at"),
  maximumUses: integer("maximum_uses"),
  active: boolean("active").notNull().default(true),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: moment("created_at").notNull().defaultNow(),
}, t => [
  uniqueIndex("promotion_code").on(sql`upper(${t.code})`),
  check("promotion_percent", sql`${t.percent} between 1 and 100`),
  check("promotion_dates", sql`${t.endsAt} is null or ${t.endsAt} > ${t.startsAt}`),
]);

export const cartItem = pgTable("cart_item", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => product.id, { onDelete: "cascade" }),
  addedAt: moment("added_at").notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.userId, t.productId] })]);

export const storeOrder = pgTable("store_order", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: bigint("number", { mode: "number" }).notNull().generatedAlwaysAsIdentity({ startWith: 1001 }).unique(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  requestId: uuid("request_id").notNull(),
  kind: text("kind").$type<"products" | "subscription">().notNull().default("products"),
  // The subscription being bought, kept until payment succeeds.
  subscriptionRequest: jsonb("subscription_request").$type<{ kind: "plan" | "hosting"; planId?: string; resource?: string; quantity: number; interval: "month" | "year" }>(),
  // The subscription this order started or renewed.
  subscriptionId: uuid("subscription_id").references(() => subscription.id, { onDelete: "restrict" }),
  status: text("status").$type<"pending" | "paid" | "failed" | "canceled" | "partially-refunded" | "refunded">().notNull().default("pending"),
  currency: text("currency").notNull(),
  subtotalCents: integer("subtotal_cents").notNull(),
  discountCents: integer("discount_cents").notNull().default(0),
  totalCents: integer("total_cents").notNull(),
  refundedCents: integer("refunded_cents").notNull().default(0),
  promotionId: uuid("promotion_id").references(() => promotion.id, { onDelete: "restrict" }),
  provider: text("provider").notNull(),
  providerReference: text("provider_reference"),
  createdAt: moment("created_at").notNull().defaultNow(),
  paidAt: moment("paid_at"),
}, t => [
  uniqueIndex("store_order_request").on(t.userId, t.requestId),
  uniqueIndex("store_order_provider_reference").on(t.provider, t.providerReference),
  index("store_order_user").on(t.userId, t.createdAt),
  index("store_order_status").on(t.status, t.createdAt),
  check("store_order_total", sql`${t.totalCents} = ${t.subtotalCents} - ${t.discountCents} and ${t.totalCents} >= 0 and ${t.discountCents} >= 0 and ${t.refundedCents} between 0 and ${t.totalCents}`),
  check("store_order_status", sql`${t.status} in ('pending','paid','failed','canceled','partially-refunded','refunded')`),
]);

export const orderLine = pgTable("order_line", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => storeOrder.id, { onDelete: "restrict" }),
  productId: uuid("product_id").references(() => product.id, { onDelete: "restrict" }),
  versionId: uuid("version_id").references(() => productVersion.id, { onDelete: "restrict" }),
  sellerId: text("seller_id").references(() => user.id, { onDelete: "restrict" }),
  title: text("title").notNull(),
  priceCents: integer("price_cents").notNull(),
  discountCents: integer("discount_cents").notNull().default(0),
  totalCents: integer("total_cents").notNull(),
  // The commission in effect at purchase, in hundredths of a percent.
  commissionBps: integer("commission_bps"),
  refundedCents: integer("refunded_cents").notNull().default(0),
}, t => [
  uniqueIndex("order_line_product").on(t.orderId, t.productId),
  index("order_line_seller").on(t.sellerId),
  check("order_line_total", sql`${t.totalCents} = ${t.priceCents} - ${t.discountCents} and ${t.totalCents} >= 0 and ${t.refundedCents} between 0 and ${t.totalCents}`),
]);

/** One row per provider notification, so a repeated message is processed once. */
export const paymentEvent = pgTable("payment_event", {
  provider: text("provider").notNull(),
  eventId: text("event_id").notNull(),
  type: text("type").notNull(),
  orderId: uuid("order_id").references(() => storeOrder.id, { onDelete: "restrict" }),
  outcome: text("outcome").notNull(),
  receivedAt: moment("received_at").notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.provider, t.eventId] }), index("payment_event_order").on(t.orderId)]);

/** Permanent ownership. Independent of any membership or subscription. */
export const entitlement = pgTable("entitlement", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  productId: uuid("product_id").notNull().references(() => product.id, { onDelete: "restrict" }),
  versionId: uuid("version_id").notNull().references(() => productVersion.id, { onDelete: "restrict" }),
  source: text("source").$type<"purchase" | "grant" | "bundle">().notNull(),
  orderLineId: uuid("order_line_id").references(() => orderLine.id, { onDelete: "restrict" }),
  parentId: uuid("parent_id").references((): AnyPgColumn => entitlement.id, { onDelete: "restrict" }),
  grantedBy: text("granted_by").references(() => user.id, { onDelete: "set null" }),
  reason: text("reason").notNull().default(""),
  grantedAt: moment("granted_at").notNull().defaultNow(),
  revokedAt: moment("revoked_at"),
  revokedReason: text("revoked_reason"),
}, t => [
  uniqueIndex("entitlement_line").on(t.orderLineId),
  uniqueIndex("entitlement_bundle_item").on(t.parentId, t.productId),
  index("entitlement_owner").on(t.userId, t.productId),
  check("entitlement_source", sql`(${t.source} = 'purchase') = (${t.orderLineId} is not null) and (${t.source} = 'bundle') = (${t.parentId} is not null)`),
  check("entitlement_revocation", sql`(${t.revokedAt} is null) = (${t.revokedReason} is null)`),
]);

/**
 * The library records a purchase lets someone use, including what those records need. Rebuilt each time the
 * purchase is delivered. The records stay their creator's.
 */
export const libraryGrant = pgTable("library_grant", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  entitlementId: uuid("entitlement_id").notNull().references(() => entitlement.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  raceId: integer("race_id").references(() => race.id, { onDelete: "restrict" }),
  creatureId: integer("creature_id").references(() => creature.id, { onDelete: "restrict" }),
  skillId: integer("skill_id").references(() => skill.id, { onDelete: "restrict" }),
  derivedAbilityId: integer("derived_ability_id").references(() => derivedAbility.id, { onDelete: "restrict" }),
  itemId: integer("item_id").references(() => item.id, { onDelete: "restrict" }),
}, t => [
  index("library_grant_user").on(t.userId),
  index("library_grant_entitlement").on(t.entitlementId),
  uniqueIndex("library_grant_race").on(t.raceId, t.entitlementId).where(sql`${t.raceId} is not null`),
  uniqueIndex("library_grant_creature").on(t.creatureId, t.entitlementId).where(sql`${t.creatureId} is not null`),
  uniqueIndex("library_grant_skill").on(t.skillId, t.entitlementId).where(sql`${t.skillId} is not null`),
  uniqueIndex("library_grant_ability").on(t.derivedAbilityId, t.entitlementId).where(sql`${t.derivedAbilityId} is not null`),
  uniqueIndex("library_grant_item").on(t.itemId, t.entitlementId).where(sql`${t.itemId} is not null`),
  check("library_grant_one_record", sql`num_nonnulls(${t.raceId}, ${t.creatureId}, ${t.skillId}, ${t.derivedAbilityId}, ${t.itemId}) = 1`),
]);

export const refund = pgTable("refund", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => storeOrder.id, { onDelete: "restrict" }),
  lineId: uuid("line_id").notNull().references(() => orderLine.id, { onDelete: "restrict" }),
  amountCents: integer("amount_cents").notNull(),
  status: text("status").$type<"requested" | "declined" | "completed">().notNull().default("requested"),
  requestedBy: text("requested_by").notNull().references(() => user.id, { onDelete: "restrict" }),
  reason: text("reason").notNull(),
  decidedBy: text("decided_by").references(() => user.id, { onDelete: "set null" }),
  decisionNote: text("decision_note").notNull().default(""),
  // Null until decided: whether the customer keeps access is recorded each time.
  accessRemoved: boolean("access_removed"),
  providerReference: text("provider_reference").unique(),
  createdAt: moment("created_at").notNull().defaultNow(),
  decidedAt: moment("decided_at"),
}, t => [
  uniqueIndex("refund_open").on(t.lineId).where(sql`${t.status} = 'requested'`),
  index("refund_order").on(t.orderId),
  check("refund_amount", sql`${t.amountCents} >= 0`),
  check("refund_status", sql`${t.status} in ('requested','declined','completed')`),
]);

/** Signed amounts. A seller's balance is the sum of their rows. Nothing is edited. */
export const ledgerEntry = pgTable("ledger_entry", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  sellerId: text("seller_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  kind: text("kind").$type<"sale" | "commission" | "refund" | "commission-return" | "payout" | "adjustment">().notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  lineId: uuid("line_id").references(() => orderLine.id, { onDelete: "restrict" }),
  refundId: uuid("refund_id").references(() => refund.id, { onDelete: "restrict" }),
  note: text("note").notNull().default(""),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: moment("created_at").notNull().defaultNow(),
}, t => [
  index("ledger_entry_seller").on(t.sellerId, t.id),
  uniqueIndex("ledger_entry_once").on(t.kind, t.lineId).where(sql`${t.kind} in ('sale','commission')`),
  uniqueIndex("ledger_entry_refund_once").on(t.kind, t.refundId),
]);
