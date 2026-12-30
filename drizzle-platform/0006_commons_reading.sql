CREATE TABLE "platform"."announcement_room" (
	"room_id" integer PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform"."conversation_reader" (
	"user_id" text NOT NULL,
	"room_id" integer NOT NULL,
	"read_through" integer DEFAULT 0 NOT NULL,
	"muted" boolean DEFAULT false NOT NULL,
	"hidden_through" integer,
	CONSTRAINT "conversation_reader_user_id_room_id_pk" PRIMARY KEY("user_id","room_id")
);
--> statement-breakpoint
CREATE TABLE "platform"."member_notice" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "platform"."member_notice_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"actor_id" text,
	"message_id" integer,
	"detail" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "member_notice_kind" CHECK ("platform"."member_notice"."kind" in ('mention','friend-request','friend-accepted','message-removed','posting-paused'))
);
--> statement-breakpoint
CREATE TABLE "platform"."member_presence" (
	"user_id" text PRIMARY KEY NOT NULL,
	"seen_at" timestamp with time zone,
	"status" text DEFAULT 'online' NOT NULL,
	CONSTRAINT "member_presence_status" CHECK ("platform"."member_presence"."status" in ('online','away','busy','invisible'))
);
--> statement-breakpoint
ALTER TABLE "platform"."community_preference" ADD COLUMN "presence" text DEFAULT 'friends' NOT NULL;--> statement-breakpoint
ALTER TABLE "platform"."community_preference" ADD COLUMN "mentions" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "platform"."announcement_room" ADD CONSTRAINT "announcement_room_room_id_chat_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_room"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."conversation_reader" ADD CONSTRAINT "conversation_reader_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."conversation_reader" ADD CONSTRAINT "conversation_reader_room_id_chat_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_room"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_notice" ADD CONSTRAINT "member_notice_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_notice" ADD CONSTRAINT "member_notice_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_notice" ADD CONSTRAINT "member_notice_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."member_presence" ADD CONSTRAINT "member_presence_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversation_reader_room" ON "platform"."conversation_reader" USING btree ("room_id");--> statement-breakpoint
CREATE INDEX "member_notice_user" ON "platform"."member_notice" USING btree ("user_id","id");--> statement-breakpoint
CREATE INDEX "member_notice_message" ON "platform"."member_notice" USING btree ("message_id");--> statement-breakpoint
ALTER TABLE "platform"."community_preference" ADD CONSTRAINT "community_preference_presence" CHECK ("platform"."community_preference"."presence" in ('everyone','friends','nobody'));