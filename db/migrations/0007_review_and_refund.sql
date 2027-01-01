ALTER TABLE "books" ADD COLUMN "can_download" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "buyer_refund_at" timestamp with time zone;--> statement-breakpoint
-- Books already finished could be downloaded, so they still can be.
UPDATE "books" SET "can_download" = true WHERE "status" = 'ready';
