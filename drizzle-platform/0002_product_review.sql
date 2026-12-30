ALTER TABLE "platform"."product_version" DROP CONSTRAINT "product_version_contents";--> statement-breakpoint
ALTER TABLE "platform"."subscription" ADD COLUMN "next_plan_id" text;--> statement-breakpoint
ALTER TABLE "platform"."subscription" ADD COLUMN "next_interval" text;--> statement-breakpoint
ALTER TABLE "platform"."subscription" ADD COLUMN "next_price_cents" integer;--> statement-breakpoint
ALTER TABLE "platform"."product" ADD COLUMN "cover_file_id" uuid;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD COLUMN "listing" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD COLUMN "status" text DEFAULT 'draft' NOT NULL;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD COLUMN "review_note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD COLUMN "decided_by" text;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD COLUMN "decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD COLUMN "submitted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform"."subscription" ADD CONSTRAINT "subscription_next_plan_id_membership_plan_id_fk" FOREIGN KEY ("next_plan_id") REFERENCES "platform"."membership_plan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product" ADD CONSTRAINT "product_cover_file_id_product_file_id_fk" FOREIGN KEY ("cover_file_id") REFERENCES "platform"."product_file"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD CONSTRAINT "product_version_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "product_version_open" ON "platform"."product_version" USING btree ("product_id") WHERE "platform"."product_version"."status" in ('draft','in-review','returned');--> statement-breakpoint
CREATE INDEX "product_version_review" ON "platform"."product_version" USING btree ("submitted_at") WHERE "platform"."product_version"."status" = 'in-review';--> statement-breakpoint
ALTER TABLE "platform"."subscription" ADD CONSTRAINT "subscription_next" CHECK (num_nonnulls("platform"."subscription"."next_plan_id", "platform"."subscription"."next_interval", "platform"."subscription"."next_price_cents") in (0, 3) and ("platform"."subscription"."next_plan_id" is null or "platform"."subscription"."kind" = 'plan'));--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD CONSTRAINT "product_version_status" CHECK ("platform"."product_version"."status" in ('draft','in-review','approved','returned'));--> statement-breakpoint
ALTER TABLE "platform"."product_version" ADD CONSTRAINT "product_version_contents" CHECK (jsonb_typeof("platform"."product_version"."contents") = 'array' and jsonb_array_length("platform"."product_version"."contents") <= 50 and ("platform"."product_version"."status" in ('draft','returned') or jsonb_array_length("platform"."product_version"."contents") >= 1));