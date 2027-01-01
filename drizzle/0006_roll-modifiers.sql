ALTER TABLE "campaign_character_active_modifier" DROP CONSTRAINT "campaign_character_active_modifier_channel_valid";--> statement-breakpoint
ALTER TABLE "campaign_character_active_condition" ADD COLUMN "linger_steps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_character_active_modifier" ADD COLUMN "linger_steps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_session_effect_duration_binding" ADD COLUMN "linger_steps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_character_active_modifier" ADD CONSTRAINT "campaign_character_active_modifier_channel_valid" CHECK ("campaign_character_active_modifier"."modifier_channel" IN ('attribute','skill','movement','initiative','soak','damage','roll'));