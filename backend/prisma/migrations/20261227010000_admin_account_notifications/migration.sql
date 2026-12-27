-- Admin account notification preferences: per-admin opt-in for SMS / email
-- notifications from the admin account page. Default on, so existing
-- accounts keep receiving notifications until they opt out.
ALTER TABLE "User" ADD COLUMN "notifySms" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "notifyEmail" BOOLEAN NOT NULL DEFAULT true;
