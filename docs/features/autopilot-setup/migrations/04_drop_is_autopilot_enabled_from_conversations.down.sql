-- autopilot-setup 04 rollback. Restores the column as it was before this feature; every row gets false,
-- which equals its pre-feature value (nothing in the codebase ever wrote true).
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "is_autopilot_enabled" boolean DEFAULT false NOT NULL;
