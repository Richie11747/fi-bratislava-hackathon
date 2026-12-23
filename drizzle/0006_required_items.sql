ALTER TABLE "hackathons" ADD COLUMN IF NOT EXISTS "required_items" text[] DEFAULT '{}'::text[] NOT NULL;
