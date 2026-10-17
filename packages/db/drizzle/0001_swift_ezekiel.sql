CREATE TYPE "public"."feedback_type" AS ENUM('PRO_WAITLIST', 'FEATURE_REQUEST', 'GENERAL_FEEDBACK');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"type" "feedback_type" NOT NULL,
	"contact" text NOT NULL,
	"shop_url" text,
	"message" text,
	"ip_address" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "customer_avatar" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "unread_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "reaction" text;