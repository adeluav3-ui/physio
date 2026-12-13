-- The owner confirmed every library exercise has been clinically reviewed and approved.
-- Marks the library exercises reviewed. Children's exercises (PD-) are left as they are,
-- and so are exercises not from the library spreadsheet (no csvId).
UPDATE "Exercise"
SET "clinicalReview" = true, "updatedAt" = now()
WHERE "csvId" IS NOT NULL
  AND "csvId" NOT LIKE 'PD-%'
  AND "clinicalReview" = false;
