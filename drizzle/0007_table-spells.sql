CREATE TABLE "campaign_character_table_spell" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"document_json" jsonb NOT NULL,
	"allocation_id" integer,
	"saved_spell_id" integer,
	"circumstance" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_character_table_spell_document_object" CHECK (jsonb_typeof("campaign_character_table_spell"."document_json") = 'object'),
	CONSTRAINT "campaign_character_table_spell_from_one" CHECK (num_nonnulls("campaign_character_table_spell"."allocation_id", "campaign_character_table_spell"."saved_spell_id") <= 1),
	CONSTRAINT "campaign_character_table_spell_circumstance_valid" CHECK ("campaign_character_table_spell"."circumstance" IN ('have-framework', 'no-framework', 'no-open-framework-slot') OR "campaign_character_table_spell"."circumstance" = 'have-spell' AND num_nonnulls("campaign_character_table_spell"."allocation_id", "campaign_character_table_spell"."saved_spell_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "campaign_character_table_spell" ADD CONSTRAINT "campaign_character_table_spell_character_id_campaign_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."campaign_character"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_character_table_spell" ADD CONSTRAINT "campaign_character_table_spell_allocation_id_campaign_character_skill_allocation_id_fk" FOREIGN KEY ("allocation_id") REFERENCES "public"."campaign_character_skill_allocation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_character_table_spell" ADD CONSTRAINT "campaign_character_table_spell_saved_spell_id_campaign_character_spell_document_id_fk" FOREIGN KEY ("saved_spell_id") REFERENCES "public"."campaign_character_spell_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_character_table_spell_character_uq" ON "campaign_character_table_spell" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "campaign_character_table_spell_allocation_idx" ON "campaign_character_table_spell" USING btree ("allocation_id");--> statement-breakpoint
CREATE INDEX "campaign_character_table_spell_saved_idx" ON "campaign_character_table_spell" USING btree ("saved_spell_id");