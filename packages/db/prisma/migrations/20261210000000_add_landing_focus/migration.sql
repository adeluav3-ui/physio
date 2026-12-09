-- Which audience the public landing page leads with. Set from the admin Pilot page.
-- Values: 'specialists' | 'patients' | 'balanced'. Existing rows keep the current behaviour.
ALTER TABLE "pilot_settings"
    ADD COLUMN "landingFocus" TEXT NOT NULL DEFAULT 'specialists';
