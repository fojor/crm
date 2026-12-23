CREATE TYPE "public"."conversation_pause_reason" AS ENUM('SELLER', 'NEEDS_PERSON');--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "pause_reason" "conversation_pause_reason";--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "paused_at" timestamp;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "autopilot_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "autopilot_admitted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "terms_doc_url" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "terms_doc_file_id" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "terms_doc_checked_at" timestamp;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "stock_sheet_url" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "stock_sheet_file_id" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "stock_sheet_checked_at" timestamp;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "conversations_seller_id_last_message_at_idx" ON "conversations" USING btree ("seller_id","last_message_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "messages_conversation_id_created_at_idx" ON "messages" USING btree ("conversation_id","created_at");