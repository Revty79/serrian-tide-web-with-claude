CREATE TABLE "platform"."board_entry" (
	"message_id" integer PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"title" text,
	CONSTRAINT "board_entry_title" CHECK (("platform"."board_entry"."message_id" = "platform"."board_entry"."post_id") = ("platform"."board_entry"."title" is not null) and length(btrim(coalesce("platform"."board_entry"."title", 'reply'))) between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE "platform"."message_reply" (
	"message_id" integer PRIMARY KEY NOT NULL,
	"replied_to" integer
);
--> statement-breakpoint
CREATE TABLE "platform"."message_version" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "platform"."message_version_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"message_id" integer NOT NULL,
	"content" text NOT NULL,
	"replaced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform"."post_reader" (
	"user_id" text NOT NULL,
	"post_id" integer NOT NULL,
	"read_through" integer NOT NULL,
	CONSTRAINT "post_reader_user_id_post_id_pk" PRIMARY KEY("user_id","post_id")
);
--> statement-breakpoint
CREATE TABLE "platform"."room_detail" (
	"room_id" integer PRIMARY KEY NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"position" integer NOT NULL,
	"board" boolean DEFAULT false NOT NULL,
	CONSTRAINT "room_detail_about" CHECK (length("platform"."room_detail"."about") <= 200)
);
--> statement-breakpoint
ALTER TABLE "platform"."member_notice" DROP CONSTRAINT "member_notice_kind";--> statement-breakpoint
ALTER TABLE "platform"."board_entry" ADD CONSTRAINT "board_entry_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."board_entry" ADD CONSTRAINT "board_entry_post_id_chat_message_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."message_reply" ADD CONSTRAINT "message_reply_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."message_reply" ADD CONSTRAINT "message_reply_replied_to_chat_message_id_fk" FOREIGN KEY ("replied_to") REFERENCES "public"."chat_message"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."message_version" ADD CONSTRAINT "message_version_message_id_chat_message_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."post_reader" ADD CONSTRAINT "post_reader_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."post_reader" ADD CONSTRAINT "post_reader_post_id_chat_message_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."chat_message"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."room_detail" ADD CONSTRAINT "room_detail_room_id_chat_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_room"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "board_entry_post" ON "platform"."board_entry" USING btree ("post_id","message_id");--> statement-breakpoint
CREATE INDEX "message_reply_to" ON "platform"."message_reply" USING btree ("replied_to");--> statement-breakpoint
CREATE INDEX "message_version_message" ON "platform"."message_version" USING btree ("message_id");--> statement-breakpoint
CREATE INDEX "post_reader_post" ON "platform"."post_reader" USING btree ("post_id");--> statement-breakpoint
ALTER TABLE "platform"."member_notice" ADD CONSTRAINT "member_notice_kind" CHECK ("platform"."member_notice"."kind" in ('mention','reply','friend-request','friend-accepted','message-removed','posting-paused'));