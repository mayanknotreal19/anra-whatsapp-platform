CREATE TABLE "ad_lead" ("id" UUID NOT NULL,"workspaceId" UUID NOT NULL,"contactId" UUID NOT NULL,"sourceAdId" TEXT NOT NULL,"sourceUrl" TEXT,"headline" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "ad_lead_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "ad_lead_workspaceId_contactId_sourceAdId_key" ON "ad_lead"("workspaceId","contactId","sourceAdId");
CREATE INDEX "ad_lead_workspaceId_createdAt_idx" ON "ad_lead"("workspaceId","createdAt");
ALTER TABLE "ad_lead" ADD CONSTRAINT "ad_lead_workspaceId_fkey" FOREIGN KEY("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE;
ALTER TABLE "ad_lead" ADD CONSTRAINT "ad_lead_contactId_fkey" FOREIGN KEY("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE;
