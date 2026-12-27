-- SMS send log: every console/HTTP send is recorded (OTP codes masked in text).
CREATE TABLE "SmsLog" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "templateKey" TEXT,
    "provider" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "providerRef" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SmsLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SmsLog_mobile_createdAt_idx" ON "SmsLog"("mobile", "createdAt");
CREATE INDEX "SmsLog_templateKey_createdAt_idx" ON "SmsLog"("templateKey", "createdAt");
CREATE INDEX "SmsLog_createdAt_idx" ON "SmsLog"("createdAt");
