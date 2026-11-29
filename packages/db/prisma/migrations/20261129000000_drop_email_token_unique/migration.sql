-- Drop unique constraint on EmailToken.token so OTP codes (6 digits) can be
-- reused across different users without collision errors.
DROP INDEX IF EXISTS "EmailToken_token_key";
ALTER TABLE "EmailToken" DROP CONSTRAINT IF EXISTS "EmailToken_token_key";
