ALTER TABLE "user" ADD COLUMN "can_make_books" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "code_tries" integer DEFAULT 0 NOT NULL;