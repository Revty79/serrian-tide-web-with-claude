CREATE TABLE "library_grant" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "library_grant_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"entitlement_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"race_id" integer,
	"creature_id" integer,
	"skill_id" integer,
	"derived_ability_id" integer,
	"item_id" integer,
	CONSTRAINT "library_grant_one_record" CHECK (num_nonnulls("library_grant"."race_id", "library_grant"."creature_id", "library_grant"."skill_id", "library_grant"."derived_ability_id", "library_grant"."item_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "product_version" DROP CONSTRAINT "product_version_contents";--> statement-breakpoint
ALTER TABLE "library_grant" ADD CONSTRAINT "library_grant_entitlement_id_entitlement_id_fk" FOREIGN KEY ("entitlement_id") REFERENCES "public"."entitlement"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_grant" ADD CONSTRAINT "library_grant_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_grant" ADD CONSTRAINT "library_grant_race_id_races_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."races"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_grant" ADD CONSTRAINT "library_grant_creature_id_creatures_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creatures"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_grant" ADD CONSTRAINT "library_grant_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_grant" ADD CONSTRAINT "library_grant_derived_ability_id_derived_ability_id_fk" FOREIGN KEY ("derived_ability_id") REFERENCES "public"."derived_ability"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_grant" ADD CONSTRAINT "library_grant_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "library_grant_user" ON "library_grant" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "library_grant_entitlement" ON "library_grant" USING btree ("entitlement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "library_grant_race" ON "library_grant" USING btree ("race_id","entitlement_id") WHERE "library_grant"."race_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "library_grant_creature" ON "library_grant" USING btree ("creature_id","entitlement_id") WHERE "library_grant"."creature_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "library_grant_skill" ON "library_grant" USING btree ("skill_id","entitlement_id") WHERE "library_grant"."skill_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "library_grant_ability" ON "library_grant" USING btree ("derived_ability_id","entitlement_id") WHERE "library_grant"."derived_ability_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "library_grant_item" ON "library_grant" USING btree ("item_id","entitlement_id") WHERE "library_grant"."item_id" is not null;--> statement-breakpoint
ALTER TABLE "product_version" ADD CONSTRAINT "product_version_contents" CHECK (jsonb_typeof("product_version"."contents") = 'array' and jsonb_array_length("product_version"."contents") <= 500 and ("product_version"."status" in ('draft','returned') or jsonb_array_length("product_version"."contents") >= 1));