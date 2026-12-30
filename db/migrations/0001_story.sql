ALTER TABLE "books" ADD COLUMN "busy_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "pronouns" text NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "brief_stale" boolean DEFAULT false NOT NULL;