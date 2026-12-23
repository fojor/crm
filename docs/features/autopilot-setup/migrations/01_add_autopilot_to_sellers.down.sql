-- autopilot-setup 01 rollback. Drops the switch, the admission and both links (data loss by design).
ALTER TABLE "sellers" DROP COLUMN IF EXISTS "stock_sheet_checked_at";--> statement-breakpoint
ALTER TABLE "sellers" DROP COLUMN IF EXISTS "stock_sheet_file_id";--> statement-breakpoint
ALTER TABLE "sellers" DROP COLUMN IF EXISTS "stock_sheet_url";--> statement-breakpoint
ALTER TABLE "sellers" DROP COLUMN IF EXISTS "terms_doc_checked_at";--> statement-breakpoint
ALTER TABLE "sellers" DROP COLUMN IF EXISTS "terms_doc_file_id";--> statement-breakpoint
ALTER TABLE "sellers" DROP COLUMN IF EXISTS "terms_doc_url";--> statement-breakpoint
ALTER TABLE "sellers" DROP COLUMN IF EXISTS "autopilot_admitted";--> statement-breakpoint
ALTER TABLE "sellers" DROP COLUMN IF EXISTS "autopilot_enabled";
