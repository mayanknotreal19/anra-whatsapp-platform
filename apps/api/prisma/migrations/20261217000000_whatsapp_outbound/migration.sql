ALTER TABLE "Message" ADD COLUMN "whatsappPhoneNumberId" TEXT,
ADD COLUMN "providerTimestamp" TIMESTAMP(3), ADD COLUMN "clientRequestId" UUID,
ADD COLUMN "deliveryStatus" TEXT NOT NULL DEFAULT 'RECORDED';
CREATE UNIQUE INDEX "Message_workspaceId_clientRequestId_key" ON "Message"("workspaceId", "clientRequestId");
CREATE INDEX "Message_workspaceId_conversationId_providerTimestamp_idx" ON "Message"("workspaceId", "conversationId", "providerTimestamp");
CREATE TABLE "WhatsAppDeliveryStatus" (
  "id" UUID NOT NULL, "workspaceId" UUID NOT NULL, "phoneNumberId" TEXT NOT NULL,
  "providerMessageId" TEXT NOT NULL, "status" TEXT NOT NULL, "eventTimestamp" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WhatsAppDeliveryStatus_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WhatsAppDeliveryStatus_workspaceId_providerMessageId_status_eventTimestamp_key" ON "WhatsAppDeliveryStatus"("workspaceId", "providerMessageId", "status", "eventTimestamp");
CREATE INDEX "WhatsAppDeliveryStatus_workspaceId_providerMessageId_idx" ON "WhatsAppDeliveryStatus"("workspaceId", "providerMessageId");
