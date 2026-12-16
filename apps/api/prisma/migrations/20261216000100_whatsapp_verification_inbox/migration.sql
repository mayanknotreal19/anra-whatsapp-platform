ALTER TABLE "WhatsAppAccount"
  ADD COLUMN "verificationMode" TEXT NOT NULL DEFAULT 'mock',
  ADD COLUMN "displayPhoneNumber" TEXT,
  ADD COLUMN "verifiedName" TEXT,
  ADD COLUMN "nameStatus" TEXT,
  ADD COLUMN "codeVerificationStatus" TEXT,
  ADD COLUMN "metaStatus" TEXT;

ALTER TABLE "Message" ADD COLUMN "providerMessageId" TEXT;
CREATE UNIQUE INDEX "Message_providerMessageId_key" ON "Message"("providerMessageId");
