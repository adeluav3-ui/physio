-- Section 12: specialist booking links, attribution, flyers.

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN "referredBySpecialistId" TEXT;

-- AlterTable
ALTER TABLE "PhysioProfile" ADD COLUMN "photoConsentAt" TIMESTAMP(3),
ADD COLUMN "slug" TEXT,
ADD COLUMN "slugChangedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "pilot_settings" ADD COLUMN "ownReferralCommissionBps" INTEGER,
ADD COLUMN "ownReferralCommissionEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "LinkVisit" (
    "id" TEXT NOT NULL,
    "physioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LinkVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Flyer" (
    "id" TEXT NOT NULL,
    "physioId" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "profileHash" TEXT NOT NULL,
    "pngUrl" TEXT,
    "pdfUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Flyer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LinkVisit_physioId_createdAt_idx" ON "LinkVisit"("physioId", "createdAt");

-- CreateIndex
CREATE INDEX "Flyer_physioId_createdAt_idx" ON "Flyer"("physioId", "createdAt");

-- CreateIndex
CREATE INDEX "Appointment_referredBySpecialistId_idx" ON "Appointment"("referredBySpecialistId");

-- CreateIndex
CREATE UNIQUE INDEX "PhysioProfile_slug_key" ON "PhysioProfile"("slug");

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_referredBySpecialistId_fkey" FOREIGN KEY ("referredBySpecialistId") REFERENCES "PhysioProfile"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LinkVisit" ADD CONSTRAINT "LinkVisit_physioId_fkey" FOREIGN KEY ("physioId") REFERENCES "PhysioProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Flyer" ADD CONSTRAINT "Flyer_physioId_fkey" FOREIGN KEY ("physioId") REFERENCES "PhysioProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
