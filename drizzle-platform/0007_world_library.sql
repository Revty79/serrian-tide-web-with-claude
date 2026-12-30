CREATE TABLE "platform"."world_content" (
	"world_id" text NOT NULL,
	"kind" text NOT NULL,
	"record_id" text NOT NULL,
	"playable" boolean DEFAULT false NOT NULL,
	CONSTRAINT "world_content_world_id_kind_record_id_pk" PRIMARY KEY("world_id","kind","record_id"),
	CONSTRAINT "world_content_kind" CHECK ("platform"."world_content"."kind" in ('race','creature','item','system')),
	CONSTRAINT "world_content_playable" CHECK (not "platform"."world_content"."playable" or "platform"."world_content"."kind" = 'race')
);
--> statement-breakpoint
CREATE TABLE "platform"."world_content_moment" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "platform"."world_content_moment_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"world_id" text NOT NULL,
	"kind" text NOT NULL,
	"record_id" text NOT NULL,
	"entry_id" text NOT NULL,
	"what" text NOT NULL,
	CONSTRAINT "world_content_moment_once" UNIQUE("world_id","kind","record_id","entry_id"),
	CONSTRAINT "world_content_moment_what" CHECK ("platform"."world_content_moment"."what" in ('appeared','discovered','vanished','returned','other'))
);
--> statement-breakpoint
CREATE TABLE "platform"."world_library" (
	"world_id" text PRIMARY KEY NOT NULL,
	"item_tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"skill_exclusions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"currency" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "platform"."world_content" ADD CONSTRAINT "world_content_world_id_world_library_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "platform"."world_library"("world_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."world_content_moment" ADD CONSTRAINT "world_content_moment_record" FOREIGN KEY ("world_id","kind","record_id") REFERENCES "platform"."world_content"("world_id","kind","record_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."world_library" ADD CONSTRAINT "world_library_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "world_content_record" ON "platform"."world_content" USING btree ("kind","record_id");--> statement-breakpoint
CREATE INDEX "world_content_moment_entry" ON "platform"."world_content_moment" USING btree ("world_id","entry_id");