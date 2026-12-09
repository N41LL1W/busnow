CREATE TABLE "external_sources" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"base_url" text NOT NULL,
	"route_filter" text DEFAULT '' NOT NULL,
	"vehicle_limit" integer DEFAULT 20 NOT NULL,
	"api_key_enc" text,
	"active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"updated_by" text
);
