ALTER TYPE "public"."shop_commerce_operation_kind" ADD VALUE 'hand-over-money' BEFORE 'character-balance-correction';--> statement-breakpoint
ALTER TYPE "public"."shop_money_event_kind" ADD VALUE 'gift-character-debit' BEFORE 'character-balance-correction';--> statement-breakpoint
ALTER TYPE "public"."shop_money_event_kind" ADD VALUE 'gift-character-credit' BEFORE 'character-balance-correction';