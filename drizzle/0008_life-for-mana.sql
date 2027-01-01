ALTER TABLE "campaign_character_active_mana" DROP CONSTRAINT "campaign_character_active_mana_spent_valid";--> statement-breakpoint
ALTER TABLE "campaign_character_active_health" ADD COLUMN "burned_hp" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_character_profile" ADD COLUMN "constitution_given" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_character_active_health" ADD CONSTRAINT "campaign_character_active_health_burned_hp_valid" CHECK ("campaign_character_active_health"."burned_hp" >= 0);--> statement-breakpoint
ALTER TABLE "campaign_character_profile" ADD CONSTRAINT "campaign_character_profile_constitution_given_valid" CHECK ("campaign_character_profile"."constitution_given" >= 0);