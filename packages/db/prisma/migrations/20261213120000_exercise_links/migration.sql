-- CreateTable
CREATE TABLE "ExerciseLink" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "physioId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "note" TEXT,
    "durationDays" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "openedAt" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3),
    "inactivityEmailedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseLinkItem" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "sets" INTEGER NOT NULL,
    "reps" INTEGER NOT NULL,
    "holdSeconds" INTEGER NOT NULL DEFAULT 0,
    "frequency" TEXT NOT NULL,
    "notes" TEXT,

    CONSTRAINT "ExerciseLinkItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseLinkLog" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "feel" TEXT,
    "painScore" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseLinkLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseLink_token_key" ON "ExerciseLink"("token");

-- CreateIndex
CREATE INDEX "ExerciseLink_physioId_createdAt_idx" ON "ExerciseLink"("physioId", "createdAt");

-- CreateIndex
CREATE INDEX "ExerciseLink_expiresAt_idx" ON "ExerciseLink"("expiresAt");

-- CreateIndex
CREATE INDEX "ExerciseLinkItem_linkId_idx" ON "ExerciseLinkItem"("linkId");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseLinkLog_itemId_day_key" ON "ExerciseLinkLog"("itemId", "day");

-- AddForeignKey
ALTER TABLE "ExerciseLink" ADD CONSTRAINT "ExerciseLink_physioId_fkey" FOREIGN KEY ("physioId") REFERENCES "PhysioProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseLinkItem" ADD CONSTRAINT "ExerciseLinkItem_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "ExerciseLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseLinkItem" ADD CONSTRAINT "ExerciseLinkItem_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseLinkLog" ADD CONSTRAINT "ExerciseLinkLog_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ExerciseLinkItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
