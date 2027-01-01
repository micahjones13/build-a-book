ALTER TYPE "public"."book_status" ADD VALUE 'preview' BEFORE 'ready';--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "whole_book" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
-- Books made before there was a free first look were already drawn in full.
UPDATE "books" SET "whole_book" = true WHERE "status" IN ('illustrating', 'ready');
