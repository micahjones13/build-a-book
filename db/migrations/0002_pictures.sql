CREATE TYPE "public"."draw_state" AS ENUM('idle', 'drawing', 'failed');--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "redraws" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "sheet_approved" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "draw_state" "draw_state" DEFAULT 'idle' NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "draw_job_id" uuid;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "draw_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "draw_error" text;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "draw_state" "draw_state" DEFAULT 'idle' NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "draw_job_id" uuid;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "draw_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "draw_error" text;