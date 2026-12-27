-- Admin-managed SMS provider settings (Faraz). Dedicated table, NOT SiteSetting:
-- SiteSetting rows are exposed by the public contact-info/settings endpoints.
CREATE TABLE "SmsSetting" (
    "id" TEXT NOT NULL,
    "singletonKey" TEXT NOT NULL DEFAULT 'default',
    "provider" TEXT NOT NULL DEFAULT 'faraz',
    "apiKeyEncrypted" TEXT,
    "lineNumber" TEXT,
    "otpPatternCode" TEXT,
    "baseUrl" TEXT,
    "numberFormat" TEXT NOT NULL DEFAULT 'english',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SmsSetting_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SmsSetting_singletonKey_key" ON "SmsSetting"("singletonKey");
-- Seed the preset Rubik already has in env: Faraz + shared service line + OTP
-- pattern, awaiting only the API key (entered in admin, stored encrypted).
INSERT INTO "SmsSetting" ("id","singletonKey","provider","lineNumber","otpPatternCode","baseUrl","numberFormat","updatedAt")
VALUES ('sms-setting-default','default','faraz','90008361','ybLWi0mcW8','https://api.iranpayamak.com','english',CURRENT_TIMESTAMP)
ON CONFLICT ("singletonKey") DO NOTHING;
