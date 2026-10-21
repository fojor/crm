ALTER TABLE "orders" ADD COLUMN "payment_type" text DEFAULT 'FULL' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "advance_amount" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cod_amount" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "sender_city" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "sender_warehouse" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "sender_warehouse_ref" text;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "allow_full_prepayment" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "allow_cod" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "cod_advance_amount" integer DEFAULT 0 NOT NULL;