CREATE TABLE "platform"."member_portrait" (
	"user_id" text PRIMARY KEY NOT NULL,
	"image" "bytea" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_portrait_size" CHECK (octet_length("platform"."member_portrait"."image") between 1 and 262144)
);
--> statement-breakpoint
ALTER TABLE "platform"."member_portrait" ADD CONSTRAINT "member_portrait_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;