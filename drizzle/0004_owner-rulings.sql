ALTER TABLE "campaign" ADD COLUMN "fate_point_share" text;--> statement-breakpoint
ALTER TABLE "campaign" ADD COLUMN "fate_point_rounding" text;--> statement-breakpoint
ALTER TABLE "armor_profiles" ADD COLUMN "armor_layer" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_character_profile" ADD COLUMN "fate_roll" integer;--> statement-breakpoint
ALTER TABLE "campaign_session_periodic_health_effect" ADD COLUMN "poison" text;--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_fate_point_roll_valid" CHECK (("campaign"."fate_point_share" IS NULL AND "campaign"."fate_point_rounding" IS NULL)
        OR ("campaign"."fate_point_method" = 'Rolled' AND (("campaign"."fate_point_share" = 'full' AND "campaign"."fate_point_rounding" IS NULL)
          OR ("campaign"."fate_point_share" = 'half' AND "campaign"."fate_point_rounding" IN ('up', 'down')))));--> statement-breakpoint
ALTER TABLE "campaign_character_profile" ADD CONSTRAINT "campaign_character_profile_fate_roll_valid" CHECK ("campaign_character_profile"."fate_roll" IS NULL OR "campaign_character_profile"."fate_roll" BETWEEN 1 AND 10);--> statement-breakpoint
ALTER TABLE "campaign_session_periodic_health_effect" ADD CONSTRAINT "periodic_health_effect_poison_valid" CHECK ("campaign_session_periodic_health_effect"."poison" IS NULL OR (length(trim("campaign_session_periodic_health_effect"."poison")) > 0 AND "campaign_session_periodic_health_effect"."effect_kind" = 'health.damage'));