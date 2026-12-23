-- autopilot-setup 01 (expand): Autopilot settings on the Shop row (ADR-0004, ADR-0005).
-- Link status is derived: <file>_url set => readable at <file>_checked_at, else not linked.
ALTER TABLE "sellers" ADD COLUMN IF NOT EXISTS "autopilot_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN IF NOT EXISTS "autopilot_admitted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN IF NOT EXISTS "terms_doc_url" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN IF NOT EXISTS "terms_doc_file_id" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN IF NOT EXISTS "terms_doc_checked_at" timestamp;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN IF NOT EXISTS "stock_sheet_url" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN IF NOT EXISTS "stock_sheet_file_id" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN IF NOT EXISTS "stock_sheet_checked_at" timestamp;
