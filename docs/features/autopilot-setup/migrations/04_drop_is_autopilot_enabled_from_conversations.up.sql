-- autopilot-setup 04 (contract, release B): drop the misleading per-conversation boolean (ADR-0003).
-- Promote only in the deploy AFTER the one that stopped every read and write of is_autopilot_enabled
-- (meta-worker.ts:186, routes/conversations.ts:87, dashboard types and demo mocks); the old container
-- keeps inserting it during a redeploy.
ALTER TABLE "conversations" DROP COLUMN IF EXISTS "is_autopilot_enabled";
