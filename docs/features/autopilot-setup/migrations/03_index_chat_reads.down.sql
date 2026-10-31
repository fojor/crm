-- autopilot-setup 03 rollback.
DROP INDEX IF EXISTS "messages_conversation_id_created_at_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "conversations_seller_id_last_message_at_idx";
