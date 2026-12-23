DO $$ BEGIN CREATE TYPE "public"."application_status" AS ENUM('pending', 'approved', 'rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN CREATE TYPE "public"."hackathon_kind" AS ENUM('main', 'hosted'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hackathon_hosts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hackathon_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "host_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"host_name" text NOT NULL,
	"host_type" text NOT NULL,
	"profile_url" text NOT NULL,
	"audience" text,
	"title" text NOT NULL,
	"idea" text NOT NULL,
	"preferred_date" text,
	"status" "application_status" DEFAULT 'pending' NOT NULL,
	"decision_note" text,
	"decided_at" timestamp with time zone,
	"hackathon_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "kind" "hackathon_kind" DEFAULT 'main' NOT NULL;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "host_name" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "host_bio" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "host_url" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "host_image_url" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "main_prize" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "main_prize_note" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "organizer_name" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "organizer_seat" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "organizer_ico" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "organizer_register" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "organizer_email" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "prize_terms" text;
--> statement-breakpoint
ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "review_requested_at" timestamp with time zone;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "hackathon_hosts" ADD CONSTRAINT "hackathon_hosts_hackathon_id_hackathons_id_fk" FOREIGN KEY ("hackathon_id") REFERENCES "public"."hackathons"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "hackathon_hosts" ADD CONSTRAINT "hackathon_hosts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "host_applications" ADD CONSTRAINT "host_applications_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "host_applications" ADD CONSTRAINT "host_applications_hackathon_id_hackathons_id_fk" FOREIGN KEY ("hackathon_id") REFERENCES "public"."hackathons"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hackathon_hosts_uq" ON "hackathon_hosts" USING btree ("hackathon_id","user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hackathon_hosts_user_idx" ON "hackathon_hosts" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "host_applications_status_idx" ON "host_applications" USING btree ("status","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "host_applications_user_idx" ON "host_applications" USING btree ("user_id");
--> statement-breakpoint
-- Read and written only by the server (it connects as the owner); closed to the public Supabase keys.
ALTER TABLE "hackathon_hosts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "host_applications" ENABLE ROW LEVEL SECURITY;
