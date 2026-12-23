CREATE TABLE IF NOT EXISTS "judge_conflicts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL CONSTRAINT "judge_conflicts_submission_id_submissions_id_fk" REFERENCES "public"."submissions"("id") ON DELETE cascade,
	"judge_id" uuid NOT NULL CONSTRAINT "judge_conflicts_judge_id_profiles_id_fk" REFERENCES "public"."profiles"("id") ON DELETE cascade,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "judge_conflicts_uq" ON "judge_conflicts" USING btree ("submission_id","judge_id");--> statement-breakpoint
-- Read and written only by the server: RLS on with no policies, so the Supabase anon/auth roles can't touch it.
ALTER TABLE "judge_conflicts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "registrations" ADD COLUMN IF NOT EXISTS "confirmed_adult_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "registrations" ADD COLUMN IF NOT EXISTS "terms_version" text;--> statement-breakpoint
ALTER TABLE "registrations" ADD COLUMN IF NOT EXISTS "newsletter_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "registrations" ADD COLUMN IF NOT EXISTS "media_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "registrations" ADD COLUMN IF NOT EXISTS "partners_consent_at" timestamp with time zone;
