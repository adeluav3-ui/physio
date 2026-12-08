-- Years of experience and current practice status for professionals.
-- Nullable so existing profiles stay valid; the app prompts those professionals to fill them in.
ALTER TABLE "PhysioProfile"
    ADD COLUMN "yearsOfExperience" INTEGER,
    ADD COLUMN "currentlyPracticing" BOOLEAN,
    ADD COLUMN "practiceName" TEXT,
    ADD COLUMN "practiceLocation" TEXT;
