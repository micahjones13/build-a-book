CREATE TABLE "redraw_purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid,
	"user_id" text,
	"redraws" integer NOT NULL,
	"cents" integer NOT NULL,
	"stripe_session_id" text,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "redraw_purchases_stripeSessionId_unique" UNIQUE("stripe_session_id")
);
--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "redraws_allowed" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "rewrites" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "redraw_purchases" ADD CONSTRAINT "redraw_purchases_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "redraw_purchases" ADD CONSTRAINT "redraw_purchases_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "redraw_purchases_user_id_created_at_index" ON "redraw_purchases" USING btree ("user_id","created_at");--> statement-breakpoint
-- Books already drawn in full get what a bought book gets, and always have some left.
UPDATE "books" SET "redraws_allowed" = GREATEST(7, "redraws" + 5) WHERE "whole_book" = true;
