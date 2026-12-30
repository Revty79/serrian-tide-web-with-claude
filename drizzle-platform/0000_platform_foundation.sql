CREATE SCHEMA "platform";
--> statement-breakpoint
CREATE TABLE "platform"."admin_event" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "platform"."admin_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"occurred_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"actor_id" text,
	"target_id" text,
	"action" text NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"previous" jsonb,
	"resulting" jsonb
);
--> statement-breakpoint
CREATE TABLE "platform"."member_profile" (
	"user_id" text PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"status_reason" text DEFAULT '' NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"show_badge" boolean DEFAULT true NOT NULL,
	"animations" boolean DEFAULT true NOT NULL,
	"reduced_motion" boolean DEFAULT false NOT NULL,
	"seen_tours" text[] DEFAULT '{}'::text[] NOT NULL,
	"last_sign_in_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_profile_status_valid" CHECK ("platform"."member_profile"."status" in ('active','suspended','disabled')),
	CONSTRAINT "member_profile_bio_length" CHECK (length("platform"."member_profile"."bio") <= 500)
);
--> statement-breakpoint
CREATE TABLE "platform"."setting" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform"."staff_assignment" (
	"user_id" text NOT NULL,
	"role_id" uuid NOT NULL,
	"assigned_by" text,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_assignment_user_id_role_id_pk" PRIMARY KEY("user_id","role_id")
);
--> statement-breakpoint
CREATE TABLE "platform"."staff_role" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"permissions" text[] DEFAULT '{}'::text[] NOT NULL,
	"retired" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_role_name_length" CHECK (length(btrim("platform"."staff_role"."name")) between 1 and 48)
);
--> statement-breakpoint
CREATE TABLE "platform"."website_owner" (
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"user_id" text NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "website_owner_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "website_owner_single" CHECK ("platform"."website_owner"."singleton")
);
--> statement-breakpoint
CREATE TABLE "platform"."allowance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"resource" text NOT NULL,
	"amount" bigint NOT NULL,
	"source" text NOT NULL,
	"subscription_id" uuid,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"granted_by" text,
	"reason" text NOT NULL,
	CONSTRAINT "allowance_resource" CHECK ("platform"."allowance"."resource" in ('campaigns','worlds','storage') and "platform"."allowance"."amount" > 0),
	CONSTRAINT "allowance_source" CHECK ("platform"."allowance"."source" in ('complimentary','correction','subscription') and ("platform"."allowance"."source" = 'subscription') = ("platform"."allowance"."subscription_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "platform"."hosting_product" (
	"resource" text PRIMARY KEY NOT NULL,
	"units" bigint NOT NULL,
	"monthly_cents" integer,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "hosting_product_resource" CHECK ("platform"."hosting_product"."resource" in ('campaigns','worlds','storage')),
	CONSTRAINT "hosting_product_units" CHECK ("platform"."hosting_product"."units" > 0 and ("platform"."hosting_product"."monthly_cents" is null or "platform"."hosting_product"."monthly_cents" >= 0))
);
--> statement-breakpoint
CREATE TABLE "platform"."membership_plan" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"campaigns" integer,
	"worlds" integer,
	"storage_bytes" bigint NOT NULL,
	"publishing" boolean DEFAULT false NOT NULL,
	"subscribable" boolean DEFAULT false NOT NULL,
	"monthly_cents" integer,
	"annual_cents" integer,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "membership_plan_limits" CHECK (("platform"."membership_plan"."campaigns" is null or "platform"."membership_plan"."campaigns" >= 0) and ("platform"."membership_plan"."worlds" is null or "platform"."membership_plan"."worlds" >= 0) and "platform"."membership_plan"."storage_bytes" >= 0),
	CONSTRAINT "membership_plan_rates" CHECK (("platform"."membership_plan"."monthly_cents" is null or "platform"."membership_plan"."monthly_cents" >= 0) and ("platform"."membership_plan"."annual_cents" is null or "platform"."membership_plan"."annual_cents" >= 0)),
	CONSTRAINT "membership_plan_player_kept" CHECK ("platform"."membership_plan"."id" <> 'player' or ("platform"."membership_plan"."active" and not "platform"."membership_plan"."subscribable"))
);
--> statement-breakpoint
CREATE TABLE "platform"."membership_term" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"plan_id" text NOT NULL,
	"source" text NOT NULL,
	"subscription_id" uuid,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"granted_by" text,
	"reason" text NOT NULL,
	CONSTRAINT "membership_term_source" CHECK ("platform"."membership_term"."source" in ('complimentary','lifetime','subscription') and ("platform"."membership_term"."source" = 'subscription') = ("platform"."membership_term"."subscription_id" is not null)),
	CONSTRAINT "membership_term_dates" CHECK ("platform"."membership_term"."ends_at" is null or "platform"."membership_term"."ends_at" > "platform"."membership_term"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "platform"."subscription" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"plan_id" text,
	"resource" text,
	"quantity" integer DEFAULT 1 NOT NULL,
	"interval" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"price_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"period_start" timestamp with time zone NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"provider" text NOT NULL,
	"provider_reference" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "subscription_kind" CHECK (("platform"."subscription"."kind" = 'plan' and "platform"."subscription"."plan_id" is not null and "platform"."subscription"."resource" is null and "platform"."subscription"."quantity" = 1) or ("platform"."subscription"."kind" = 'hosting' and "platform"."subscription"."plan_id" is null and "platform"."subscription"."resource" is not null and "platform"."subscription"."quantity" between 1 and 1000)),
	CONSTRAINT "subscription_status" CHECK ("platform"."subscription"."status" in ('active','past_due','ended') and ("platform"."subscription"."status" = 'ended') = ("platform"."subscription"."ended_at" is not null)),
	CONSTRAINT "subscription_period" CHECK ("platform"."subscription"."period_end" > "platform"."subscription"."period_start" and "platform"."subscription"."interval" in ('month','year'))
);
--> statement-breakpoint
CREATE TABLE "platform"."cart_item" (
	"user_id" text NOT NULL,
	"product_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cart_item_user_id_product_id_pk" PRIMARY KEY("user_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "platform"."entitlement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"product_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"source" text NOT NULL,
	"order_line_id" uuid,
	"parent_id" uuid,
	"granted_by" text,
	"reason" text DEFAULT '' NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text,
	CONSTRAINT "entitlement_source" CHECK (("platform"."entitlement"."source" = 'purchase') = ("platform"."entitlement"."order_line_id" is not null) and ("platform"."entitlement"."source" = 'bundle') = ("platform"."entitlement"."parent_id" is not null)),
	CONSTRAINT "entitlement_revocation" CHECK (("platform"."entitlement"."revoked_at" is null) = ("platform"."entitlement"."revoked_reason" is null))
);
--> statement-breakpoint
CREATE TABLE "platform"."ledger_entry" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "platform"."ledger_entry_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"seller_id" text NOT NULL,
	"kind" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text NOT NULL,
	"line_id" uuid,
	"refund_id" uuid,
	"note" text DEFAULT '' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform"."order_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_id" uuid,
	"version_id" uuid,
	"seller_id" text,
	"title" text NOT NULL,
	"price_cents" integer NOT NULL,
	"discount_cents" integer DEFAULT 0 NOT NULL,
	"total_cents" integer NOT NULL,
	"commission_bps" integer,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "order_line_total" CHECK ("platform"."order_line"."total_cents" = "platform"."order_line"."price_cents" - "platform"."order_line"."discount_cents" and "platform"."order_line"."total_cents" >= 0 and "platform"."order_line"."refunded_cents" between 0 and "platform"."order_line"."total_cents")
);
--> statement-breakpoint
CREATE TABLE "platform"."payment_event" (
	"provider" text NOT NULL,
	"event_id" text NOT NULL,
	"type" text NOT NULL,
	"order_id" uuid,
	"outcome" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_event_provider_event_id_pk" PRIMARY KEY("provider","event_id")
);
--> statement-breakpoint
CREATE TABLE "platform"."product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"seller_id" text NOT NULL,
	"official" boolean DEFAULT false NOT NULL,
	"category_id" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"scene" text DEFAULT 'shop' NOT NULL,
	"price_cents" integer,
	"status" text DEFAULT 'draft' NOT NULL,
	"review_note" text DEFAULT '' NOT NULL,
	"live_version_id" uuid,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_slug_unique" UNIQUE("slug"),
	CONSTRAINT "product_slug_valid" CHECK ("platform"."product"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length("platform"."product"."slug") <= 80),
	CONSTRAINT "product_title_length" CHECK (length(btrim("platform"."product"."title")) between 1 and 120),
	CONSTRAINT "product_price" CHECK ("platform"."product"."price_cents" is null or "platform"."product"."price_cents" >= 0),
	CONSTRAINT "product_status" CHECK ("platform"."product"."status" in ('draft','in-review','changes-requested','published','suspended','retired')),
	CONSTRAINT "product_live" CHECK ("platform"."product"."status" <> 'published' or ("platform"."product"."live_version_id" is not null and "platform"."product"."price_cents" is not null))
);
--> statement-breakpoint
CREATE TABLE "platform"."product_category" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform"."product_file" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"product_id" uuid NOT NULL,
	"name" text NOT NULL,
	"media_type" text NOT NULL,
	"bytes" bigint NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_file_hash" CHECK ("platform"."product_file"."sha256" ~ '^[a-f0-9]{64}$' and "platform"."product_file"."bytes" > 0)
);
--> statement-breakpoint
CREATE TABLE "platform"."product_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"contents" jsonb NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_version_contents" CHECK (jsonb_typeof("platform"."product_version"."contents") = 'array' and jsonb_array_length("platform"."product_version"."contents") between 1 and 50)
);
--> statement-breakpoint
CREATE TABLE "platform"."promotion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"percent" integer NOT NULL,
	"product_id" uuid,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone,
	"maximum_uses" integer,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "promotion_percent" CHECK ("platform"."promotion"."percent" between 1 and 100),
	CONSTRAINT "promotion_dates" CHECK ("platform"."promotion"."ends_at" is null or "platform"."promotion"."ends_at" > "platform"."promotion"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "platform"."refund" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"line_id" uuid NOT NULL,
	"amount_cents" integer NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"requested_by" text NOT NULL,
	"reason" text NOT NULL,
	"decided_by" text,
	"decision_note" text DEFAULT '' NOT NULL,
	"access_removed" boolean,
	"provider_reference" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "refund_provider_reference_unique" UNIQUE("provider_reference"),
	CONSTRAINT "refund_amount" CHECK ("platform"."refund"."amount_cents" >= 0),
	CONSTRAINT "refund_status" CHECK ("platform"."refund"."status" in ('requested','declined','completed'))
);
--> statement-breakpoint
CREATE TABLE "platform"."store_order" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "platform"."store_order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1001 CACHE 1),
	"user_id" text NOT NULL,
	"request_id" uuid NOT NULL,
	"kind" text DEFAULT 'products' NOT NULL,
	"subscription_request" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"currency" text NOT NULL,
	"subtotal_cents" integer NOT NULL,
	"discount_cents" integer DEFAULT 0 NOT NULL,
	"total_cents" integer NOT NULL,
	"refunded_cents" integer DEFAULT 0 NOT NULL,
	"promotion_id" uuid,
	"provider" text NOT NULL,
	"provider_reference" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	CONSTRAINT "store_order_number_unique" UNIQUE("number"),
	CONSTRAINT "store_order_total" CHECK ("platform"."store_order"."total_cents" = "platform"."store_order"."subtotal_cents" - "platform"."store_order"."discount_cents" and "platform"."store_order"."total_cents" >= 0 and "platform"."store_order"."discount_cents" >= 0 and "platform"."store_order"."refunded_cents" between 0 and "platform"."store_order"."total_cents"),
	CONSTRAINT "store_order_status" CHECK ("platform"."store_order"."status" in ('pending','paid','failed','canceled','partially-refunded','refunded'))
);
--> statement-breakpoint
CREATE TABLE "platform"."community_preference" (
	"user_id" text PRIMARY KEY NOT NULL,
	"direct_messages" text DEFAULT 'everyone' NOT NULL,
	"friend_requests" boolean DEFAULT true NOT NULL,
	"public_profile" boolean DEFAULT false NOT NULL,
	CONSTRAINT "community_preference_messages" CHECK ("platform"."community_preference"."direct_messages" in ('everyone','friends','nobody'))
);
--> statement-breakpoint
CREATE TABLE "platform"."friendship" (
	"first_id" text NOT NULL,
	"second_id" text NOT NULL,
	"requested_by" text NOT NULL,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "friendship_first_id_second_id_pk" PRIMARY KEY("first_id","second_id"),
	CONSTRAINT "friendship_pair" CHECK ("platform"."friendship"."first_id" collate "C" < "platform"."friendship"."second_id" collate "C" and "platform"."friendship"."requested_by" in ("platform"."friendship"."first_id", "platform"."friendship"."second_id"))
);
--> statement-breakpoint
CREATE TABLE "platform"."member_block" (
	"user_id" text NOT NULL,
	"blocked_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_block_user_id_blocked_id_pk" PRIMARY KEY("user_id","blocked_id"),
	CONSTRAINT "member_block_distinct" CHECK ("platform"."member_block"."user_id" <> "platform"."member_block"."blocked_id")
);
--> statement-breakpoint
CREATE TABLE "platform"."member_restriction" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "platform"."member_restriction_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"reason" text NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"lifted_at" timestamp with time zone,
	"lifted_by" text
);
--> statement-breakpoint
CREATE TABLE "platform"."message_report" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "platform"."message_report_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"reporter_id" text NOT NULL,
	"subject_id" text NOT NULL,
	"message_id" integer,
	"room_name" text NOT NULL,
	"evidence" text NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" text,
	"resolution" text,
	CONSTRAINT "message_report_reason" CHECK (length(btrim("platform"."message_report"."reason")) between 3 and 500)
);
--> statement-breakpoint
CREATE TABLE "platform"."transfer_conflict" (
	"run_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"table_name" text NOT NULL,
	"record_key" text NOT NULL,
	"kind" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	CONSTRAINT "transfer_conflict_run_id_position_pk" PRIMARY KEY("run_id","position")
);
--> statement-breakpoint
CREATE TABLE "platform"."transfer_record" (
	"table_name" text NOT NULL,
	"record_key" text NOT NULL,
	"checksum" text NOT NULL,
	CONSTRAINT "transfer_record_table_name_record_key_pk" PRIMARY KEY("table_name","record_key")
);
--> statement-breakpoint
CREATE TABLE "platform"."transfer_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mode" text NOT NULL,
	"source" text NOT NULL,
	"status" text NOT NULL,
	"actor_id" text,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"recovery" text,
	"report" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "platform"."admin_event" ADD CONSTRAINT "admin_event_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."admin_event" ADD CONSTRAINT "admin_event_target_id_user_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_profile" ADD CONSTRAINT "member_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."setting" ADD CONSTRAINT "setting_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."staff_assignment" ADD CONSTRAINT "staff_assignment_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."staff_assignment" ADD CONSTRAINT "staff_assignment_role_id_staff_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "platform"."staff_role"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."staff_assignment" ADD CONSTRAINT "staff_assignment_assigned_by_user_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."website_owner" ADD CONSTRAINT "website_owner_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."allowance" ADD CONSTRAINT "allowance_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."allowance" ADD CONSTRAINT "allowance_subscription_id_subscription_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "platform"."subscription"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."allowance" ADD CONSTRAINT "allowance_granted_by_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."membership_term" ADD CONSTRAINT "membership_term_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."membership_term" ADD CONSTRAINT "membership_term_plan_id_membership_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "platform"."membership_plan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."membership_term" ADD CONSTRAINT "membership_term_subscription_id_subscription_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "platform"."subscription"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."membership_term" ADD CONSTRAINT "membership_term_granted_by_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."subscription" ADD CONSTRAINT "subscription_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."subscription" ADD CONSTRAINT "subscription_plan_id_membership_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "platform"."membership_plan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."subscription" ADD CONSTRAINT "subscription_resource_hosting_product_resource_fk" FOREIGN KEY ("resource") REFERENCES "platform"."hosting_product"("resource") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."cart_item" ADD CONSTRAINT "cart_item_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."cart_item" ADD CONSTRAINT "cart_item_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "platform"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."entitlement" ADD CONSTRAINT "entitlement_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."entitlement" ADD CONSTRAINT "entitlement_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "platform"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."entitlement" ADD CONSTRAINT "entitlement_version_id_product_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "platform"."product_version"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."entitlement" ADD CONSTRAINT "entitlement_order_line_id_order_line_id_fk" FOREIGN KEY ("order_line_id") REFERENCES "platform"."order_line"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."entitlement" ADD CONSTRAINT "entitlement_parent_id_entitlement_id_fk" FOREIGN KEY ("parent_id") REFERENCES "platform"."entitlement"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."entitlement" ADD CONSTRAINT "entitlement_granted_by_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."ledger_entry" ADD CONSTRAINT "ledger_entry_seller_id_user_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."ledger_entry" ADD CONSTRAINT "ledger_entry_line_id_order_line_id_fk" FOREIGN KEY ("line_id") REFERENCES "platform"."order_line"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."ledger_entry" ADD CONSTRAINT "ledger_entry_refund_id_refund_id_fk" FOREIGN KEY ("refund_id") REFERENCES "platform"."refund"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."ledger_entry" ADD CONSTRAINT "ledger_entry_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."order_line" ADD CONSTRAINT "order_line_order_id_store_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "platform"."store_order"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."order_line" ADD CONSTRAINT "order_line_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "platform"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."order_line" ADD CONSTRAINT "order_line_version_id_product_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "platform"."product_version"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."order_line" ADD CONSTRAINT "order_line_seller_id_user_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."payment_event" ADD CONSTRAINT "payment_event_order_id_store_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "platform"."store_order"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product" ADD CONSTRAINT "product_seller_id_user_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product" ADD CONSTRAINT "product_category_id_product_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "platform"."product_category"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product" ADD CONSTRAINT "product_live_version_id_product_version_id_fk" FOREIGN KEY ("live_version_id") REFERENCES "platform"."product_version"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product_file" ADD CONSTRAINT "product_file_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product_file" ADD CONSTRAINT "product_file_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "platform"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD CONSTRAINT "product_version_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "platform"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD CONSTRAINT "product_version_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."promotion" ADD CONSTRAINT "promotion_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "platform"."product"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."promotion" ADD CONSTRAINT "promotion_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."refund" ADD CONSTRAINT "refund_order_id_store_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "platform"."store_order"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."refund" ADD CONSTRAINT "refund_line_id_order_line_id_fk" FOREIGN KEY ("line_id") REFERENCES "platform"."order_line"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."refund" ADD CONSTRAINT "refund_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."refund" ADD CONSTRAINT "refund_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."store_order" ADD CONSTRAINT "store_order_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."store_order" ADD CONSTRAINT "store_order_promotion_id_promotion_id_fk" FOREIGN KEY ("promotion_id") REFERENCES "platform"."promotion"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."community_preference" ADD CONSTRAINT "community_preference_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."friendship" ADD CONSTRAINT "friendship_first_id_user_id_fk" FOREIGN KEY ("first_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."friendship" ADD CONSTRAINT "friendship_second_id_user_id_fk" FOREIGN KEY ("second_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."friendship" ADD CONSTRAINT "friendship_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_block" ADD CONSTRAINT "member_block_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_block" ADD CONSTRAINT "member_block_blocked_id_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_restriction" ADD CONSTRAINT "member_restriction_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_restriction" ADD CONSTRAINT "member_restriction_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_restriction" ADD CONSTRAINT "member_restriction_lifted_by_user_id_fk" FOREIGN KEY ("lifted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."message_report" ADD CONSTRAINT "message_report_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."message_report" ADD CONSTRAINT "message_report_subject_id_user_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."message_report" ADD CONSTRAINT "message_report_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."message_report" ADD CONSTRAINT "message_report_resolved_by_user_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."transfer_conflict" ADD CONSTRAINT "transfer_conflict_run_id_transfer_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "platform"."transfer_run"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_event_time" ON "platform"."admin_event" USING btree ("occurred_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "admin_event_target" ON "platform"."admin_event" USING btree ("target_id","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "admin_event_actor" ON "platform"."admin_event" USING btree ("actor_id","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "admin_event_action" ON "platform"."admin_event" USING btree ("action","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "member_profile_status" ON "platform"."member_profile" USING btree ("status");--> statement-breakpoint
CREATE INDEX "staff_assignment_role" ON "platform"."staff_assignment" USING btree ("role_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_role_name" ON "platform"."staff_role" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "allowance_subscription" ON "platform"."allowance" USING btree ("subscription_id");--> statement-breakpoint
CREATE INDEX "allowance_user" ON "platform"."allowance" USING btree ("user_id","resource");--> statement-breakpoint
CREATE UNIQUE INDEX "membership_plan_name" ON "platform"."membership_plan" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "membership_term_subscription" ON "platform"."membership_term" USING btree ("subscription_id");--> statement-breakpoint
CREATE INDEX "membership_term_user" ON "platform"."membership_term" USING btree ("user_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_provider_reference" ON "platform"."subscription" USING btree ("provider","provider_reference");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_one_plan" ON "platform"."subscription" USING btree ("user_id") WHERE "platform"."subscription"."kind" = 'plan' and "platform"."subscription"."status" <> 'ended';--> statement-breakpoint
CREATE INDEX "subscription_user" ON "platform"."subscription" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "entitlement_line" ON "platform"."entitlement" USING btree ("order_line_id");--> statement-breakpoint
CREATE UNIQUE INDEX "entitlement_bundle_item" ON "platform"."entitlement" USING btree ("parent_id","product_id");--> statement-breakpoint
CREATE INDEX "entitlement_owner" ON "platform"."entitlement" USING btree ("user_id","product_id");--> statement-breakpoint
CREATE INDEX "ledger_entry_seller" ON "platform"."ledger_entry" USING btree ("seller_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "ledger_entry_once" ON "platform"."ledger_entry" USING btree ("kind","line_id") WHERE "platform"."ledger_entry"."kind" in ('sale','commission');--> statement-breakpoint
CREATE UNIQUE INDEX "ledger_entry_refund_once" ON "platform"."ledger_entry" USING btree ("kind","refund_id");--> statement-breakpoint
CREATE UNIQUE INDEX "order_line_product" ON "platform"."order_line" USING btree ("order_id","product_id");--> statement-breakpoint
CREATE INDEX "order_line_seller" ON "platform"."order_line" USING btree ("seller_id");--> statement-breakpoint
CREATE INDEX "payment_event_order" ON "platform"."payment_event" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "product_listing" ON "platform"."product" USING btree ("status","category_id");--> statement-breakpoint
CREATE INDEX "product_seller" ON "platform"."product" USING btree ("seller_id");--> statement-breakpoint
CREATE INDEX "product_file_product" ON "platform"."product_file" USING btree ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_version_number" ON "platform"."product_version" USING btree ("product_id","number");--> statement-breakpoint
CREATE UNIQUE INDEX "promotion_code" ON "platform"."promotion" USING btree (upper("code"));--> statement-breakpoint
CREATE UNIQUE INDEX "refund_open" ON "platform"."refund" USING btree ("line_id") WHERE "platform"."refund"."status" = 'requested';--> statement-breakpoint
CREATE INDEX "refund_order" ON "platform"."refund" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "store_order_request" ON "platform"."store_order" USING btree ("user_id","request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "store_order_provider_reference" ON "platform"."store_order" USING btree ("provider","provider_reference");--> statement-breakpoint
CREATE INDEX "store_order_user" ON "platform"."store_order" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "store_order_status" ON "platform"."store_order" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "friendship_second" ON "platform"."friendship" USING btree ("second_id");--> statement-breakpoint
CREATE INDEX "member_block_other" ON "platform"."member_block" USING btree ("blocked_id");--> statement-breakpoint
CREATE INDEX "member_restriction_user" ON "platform"."member_restriction" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "message_report_open" ON "platform"."message_report" USING btree ("id") WHERE "platform"."message_report"."resolved_at" is null;--> statement-breakpoint
CREATE INDEX "transfer_run_time" ON "platform"."transfer_run" USING btree ("started_at" DESC NULLS LAST);