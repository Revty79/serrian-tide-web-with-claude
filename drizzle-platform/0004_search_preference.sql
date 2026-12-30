ALTER TABLE "platform"."community_preference" RENAME COLUMN "public_profile" TO "searchable";--> statement-breakpoint
ALTER TABLE "platform"."community_preference" ALTER COLUMN "searchable" SET DEFAULT true;
