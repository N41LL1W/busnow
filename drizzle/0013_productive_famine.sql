CREATE TYPE "public"."admin_role" AS ENUM('admin', 'editor', 'auditor');--> statement-breakpoint
ALTER TABLE "admins" ADD COLUMN "role" "admin_role" DEFAULT 'admin' NOT NULL;