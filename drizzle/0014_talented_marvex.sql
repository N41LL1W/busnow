CREATE TYPE "public"."ingest_status" AS ENUM('accepted', 'rejected', 'duplicate', 'ignored');--> statement-breakpoint
CREATE TABLE "accepted_messages" (
	"message_id" text PRIMARY KEY NOT NULL,
	"accepted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingest_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"received_at" timestamp DEFAULT now() NOT NULL,
	"status" "ingest_status" NOT NULL,
	"reason" text,
	"message_id" text,
	"vehicle_id" text,
	"sent_at" timestamp,
	"payload" jsonb,
	"attempts" integer DEFAULT 1 NOT NULL,
	"reprocessed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "live_positions" (
	"vehicle_id" text PRIMARY KEY NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"speed_kmh" double precision DEFAULT 0 NOT NULL,
	"heading" double precision DEFAULT 0 NOT NULL,
	"sent_at" timestamp NOT NULL,
	"received_at" timestamp DEFAULT now() NOT NULL,
	"message_id" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "ingest_log_received_idx" ON "ingest_log" USING btree ("received_at");--> statement-breakpoint
CREATE INDEX "ingest_log_status_idx" ON "ingest_log" USING btree ("status");