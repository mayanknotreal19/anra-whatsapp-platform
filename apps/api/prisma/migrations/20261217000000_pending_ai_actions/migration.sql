CREATE TABLE "PendingAiAction" (
  "id" UUID NOT NULL,
  "workspaceId" UUID NOT NULL,
  "contactId" UUID NOT NULL,
  "conversationId" UUID NOT NULL,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PendingAiAction_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PendingAiAction_workspaceId_status_idx" ON "PendingAiAction"("workspaceId", "status");
