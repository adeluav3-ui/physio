-- "Try first": exercises sent during a live session carry a dose and a status.
CREATE TYPE "ExerciseTrialStatus" AS ENUM ('SENT', 'OPENED', 'DONE', 'CANCELLED');

ALTER TABLE "SessionExercise"
    ADD COLUMN "sets" INTEGER,
    ADD COLUMN "reps" INTEGER,
    ADD COLUMN "holdSeconds" INTEGER,
    ADD COLUMN "note" TEXT,
    ADD COLUMN "status" "ExerciseTrialStatus" NOT NULL DEFAULT 'SENT',
    ADD COLUMN "openedAt" TIMESTAMP(3),
    ADD COLUMN "cancelledAt" TIMESTAMP(3);

-- Rows that already have feedback are finished.
UPDATE "SessionExercise" SET "status" = 'DONE' WHERE "feedbackAt" IS NOT NULL;
