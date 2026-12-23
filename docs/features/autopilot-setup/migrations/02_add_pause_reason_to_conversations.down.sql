-- autopilot-setup 02 rollback. Drops every recorded pause (data loss by design).
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "paused_at";--> statement-breakpoint
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "pause_reason";--> statement-breakpoint
DROP TYPE IF EXISTS "public"."conversation_pause_reason";
