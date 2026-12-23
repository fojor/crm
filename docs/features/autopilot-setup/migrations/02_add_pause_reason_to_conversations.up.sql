-- autopilot-setup 02 (expand): a pause is one nullable reason on the conversation (ADR-0003).
-- NULL = not paused, so every existing conversation starts not paused (AC-03); no backfill.
DO $$ BEGIN
 CREATE TYPE "public"."conversation_pause_reason" AS ENUM('SELLER', 'NEEDS_PERSON');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "pause_reason" "conversation_pause_reason";--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "paused_at" timestamp;
