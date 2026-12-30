ALTER TABLE "orders" ADD COLUMN "title" text NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "book_cents" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "stripe_payment_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "print_job_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_printJobId_unique" UNIQUE("print_job_id");