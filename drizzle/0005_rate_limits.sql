CREATE TABLE IF NOT EXISTS "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL
);--> statement-breakpoint
-- Server-only table: RLS on with no policies, so the Supabase anon/auth roles can't read or write it.
ALTER TABLE "rate_limits" ENABLE ROW LEVEL SECURITY;