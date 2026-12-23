CREATE TABLE IF NOT EXISTS "public_people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"company" text,
	"linkedin_url" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
-- Read and written only by the server (it connects as the owner); closed to the public Supabase keys.
ALTER TABLE "public_people" ENABLE ROW LEVEL SECURITY;
