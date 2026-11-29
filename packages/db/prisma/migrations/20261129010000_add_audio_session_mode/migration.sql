-- Add AUDIO value to the SessionMode enum.
-- Using DO block to guard against re-runs (idempotent).
DO $$ BEGIN
  ALTER TYPE "SessionMode" ADD VALUE 'AUDIO';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
