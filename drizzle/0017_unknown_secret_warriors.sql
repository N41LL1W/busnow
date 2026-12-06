CREATE TYPE "public"."attachment_owner" AS ENUM('operator', 'incident', 'stop');--> statement-breakpoint
CREATE TABLE "attachments" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_type" "attachment_owner" NOT NULL,
	"owner_id" integer NOT NULL,
	"pathname" text NOT NULL,
	"file_name" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"uploaded_by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
