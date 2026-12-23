ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "github_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "website_url" text;
