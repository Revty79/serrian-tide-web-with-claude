CREATE TABLE "campaign_character_item_wear" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_instance_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"encounter_id" integer,
	"cause" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"lost_before" integer NOT NULL,
	"lost_after" integer NOT NULL,
	"set_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_item_wear_once" UNIQUE("item_instance_id","cause"),
	CONSTRAINT "campaign_character_item_wear_valid" CHECK ("campaign_character_item_wear"."lost_before" >= 0 AND "campaign_character_item_wear"."lost_after" >= 0)
);
--> statement-breakpoint
ALTER TABLE "campaign" ADD COLUMN "gear_wears" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD COLUMN "durability_lost" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD COLUMN "loaded_in" integer;--> statement-breakpoint
ALTER TABLE "campaign_character_item_wear" ADD CONSTRAINT "campaign_character_item_wear_item_instance_id_campaign_character_item_instance_id_fk" FOREIGN KEY ("item_instance_id") REFERENCES "public"."campaign_character_item_instance"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_character_item_wear" ADD CONSTRAINT "campaign_character_item_wear_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_character_item_wear" ADD CONSTRAINT "campaign_character_item_wear_set_by_user_id_user_id_fk" FOREIGN KEY ("set_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaign_character_item_wear_character_idx" ON "campaign_character_item_wear" USING btree ("character_id","id");--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD CONSTRAINT "campaign_character_item_instance_loaded_in_campaign_character_item_instance_id_fk" FOREIGN KEY ("loaded_in") REFERENCES "public"."campaign_character_item_instance"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaign_character_item_instance_loaded_idx" ON "campaign_character_item_instance" USING btree ("loaded_in");--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD CONSTRAINT "campaign_character_item_instance_durability_valid" CHECK ("campaign_character_item_instance"."durability_lost" >= 0);--> statement-breakpoint
ALTER TABLE "campaign_character_item_instance" ADD CONSTRAINT "campaign_character_item_instance_loaded_valid" CHECK ("campaign_character_item_instance"."loaded_in" IS NULL OR "campaign_character_item_instance"."retired_at" IS NOT NULL);