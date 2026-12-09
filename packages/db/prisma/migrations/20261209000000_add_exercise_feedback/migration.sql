-- Feedback professionals send the admin about the exercise library (read-only for them).
-- CreateEnum
CREATE TYPE "ExerciseFeedbackKind" AS ENUM ('CORRECTION', 'OBSERVATION', 'ADDITION', 'OTHER');

-- CreateEnum
CREATE TYPE "ExerciseFeedbackStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateTable
CREATE TABLE "ExerciseFeedback" (
    "id" TEXT NOT NULL,
    "exerciseId" TEXT,
    "physioId" TEXT NOT NULL,
    "kind" "ExerciseFeedbackKind" NOT NULL,
    "message" TEXT NOT NULL,
    "status" "ExerciseFeedbackStatus" NOT NULL DEFAULT 'OPEN',
    "adminNote" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExerciseFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExerciseFeedback_status_createdAt_idx" ON "ExerciseFeedback"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ExerciseFeedback_physioId_createdAt_idx" ON "ExerciseFeedback"("physioId", "createdAt");

-- CreateIndex
CREATE INDEX "ExerciseFeedback_exerciseId_idx" ON "ExerciseFeedback"("exerciseId");

-- AddForeignKey
ALTER TABLE "ExerciseFeedback" ADD CONSTRAINT "ExerciseFeedback_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseFeedback" ADD CONSTRAINT "ExerciseFeedback_physioId_fkey" FOREIGN KEY ("physioId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

