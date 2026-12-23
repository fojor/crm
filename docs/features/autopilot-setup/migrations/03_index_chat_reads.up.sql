-- autopilot-setup 03: indexes for the chat list and history reads; they also cover the two unindexed FKs.
-- Plain (blocking) CREATE INDEX: drizzle's migrator applies pending migrations inside a transaction,
-- so CONCURRENTLY is not available. Acceptable at current table sizes; see the audit.
CREATE INDEX IF NOT EXISTS "conversations_seller_id_last_message_at_idx" ON "conversations" USING btree ("seller_id","last_message_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "messages_conversation_id_created_at_idx" ON "messages" USING btree ("conversation_id","created_at");
