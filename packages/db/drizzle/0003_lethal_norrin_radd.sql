ALTER TABLE "orders" ADD COLUMN "fiscal_receipt_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fiscal_receipt_url" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fiscal_receipt_status" text DEFAULT 'NONE' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fiscal_returned_at" timestamp;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "checkbox_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "checkbox_license_key" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "checkbox_cashier_login" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "checkbox_cashier_pin" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "checkbox_cashier_name" text;