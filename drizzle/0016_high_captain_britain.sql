CREATE TYPE "public"."fare_kind" AS ENUM('full', 'student', 'senior');--> statement-breakpoint
CREATE TYPE "public"."incident_kind" AS ENUM('detour', 'breakdown', 'delay', 'accident', 'other');--> statement-breakpoint
CREATE TABLE "fares" (
	"id" serial PRIMARY KEY NOT NULL,
	"line_id" integer,
	"kind" "fare_kind" NOT NULL,
	"amount_cents" integer NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incidents" (
	"id" serial PRIMARY KEY NOT NULL,
	"occurred_at" timestamp NOT NULL,
	"kind" "incident_kind" NOT NULL,
	"line_id" integer,
	"vehicle_code" text,
	"description" text NOT NULL,
	"resolved_at" timestamp,
	"resolution" text,
	"created_by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "operators" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"cnpj" text,
	"contact_name" text,
	"contact_phone" text,
	"contact_email" text,
	"contract_number" text,
	"contract_start" date,
	"contract_end" date,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lines" ADD COLUMN "operator_id" integer;--> statement-breakpoint
ALTER TABLE "lines" ADD COLUMN "starts_on" date;--> statement-breakpoint
ALTER TABLE "lines" ADD COLUMN "ends_on" date;--> statement-breakpoint
ALTER TABLE "fares" ADD CONSTRAINT "fares_line_id_lines_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_line_id_lines_id_fk" FOREIGN KEY ("line_id") REFERENCES "public"."lines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lines" ADD CONSTRAINT "lines_operator_id_operators_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operators"("id") ON DELETE set null ON UPDATE no action;