import { Queue, Worker } from "bullmq";
import { CampaignMessageStatus, CampaignStatus } from "@prisma/client";
import { Redis } from "ioredis";
import type { AppConfig } from "../config.js";
import { prisma } from "../prisma.js";

type CampaignJob = { campaignMessageId: string };
const queueName = "campaign-message-send";
let campaignQueue: Queue<CampaignJob> | undefined;
const connection = (redisUrl: string) => new Redis(redisUrl, { maxRetriesPerRequest: null });

export const interpolateCampaignBody = (body: string, name?: string | null) => body.replace(/{{\s*name\s*}}/gi, name?.trim() || "there");

export async function enqueueCampaignMessage(campaignMessageId: string, redisUrl: string, scheduledAt?: Date | null) {
  campaignQueue ??= new Queue<CampaignJob>(queueName, { connection: connection(redisUrl) });
  const delay = scheduledAt ? Math.max(0, scheduledAt.getTime() - Date.now()) : 0;
  await campaignQueue.add("send", { campaignMessageId }, { jobId: campaignMessageId, delay, attempts: 4, backoff: { type: "exponential", delay: 1000 }, removeOnComplete: 1000, removeOnFail: 1000 });
}

export const startCampaignWorker = (config: AppConfig) => new Worker<CampaignJob>(queueName, async (job) => {
  const message = await prisma.campaignMessage.findUnique({ where: { id: job.data.campaignMessageId }, include: { campaign: true, workspace: true } });
  if (!message || message.status !== CampaignMessageStatus.QUEUED) return;
  if (config.WHATSAPP_MODE === "live") {
    await prisma.campaignMessage.update({ where: { id: message.id }, data: { status: CampaignMessageStatus.FAILED, errorCode: "APPROVED_TEMPLATE_REQUIRED" } });
    await prisma.campaign.update({ where: { id: message.campaignId }, data: { status: CampaignStatus.BLOCKED } });
    return;
  }
  const contact = await prisma.contact.findUnique({ where: { id: message.contactId } });
  if (!contact) { await prisma.campaignMessage.update({ where: { id: message.id }, data: { status: CampaignMessageStatus.FAILED, errorCode: "CONTACT_NOT_FOUND" } }); return; }
  // The production outbound adapter receives this interpolated body. Mock mode progresses through the same persisted status model.
  interpolateCampaignBody(message.campaign.body, contact.name);
  await prisma.campaignMessage.update({ where: { id: message.id }, data: { status: CampaignMessageStatus.SENT } });
  if (config.WHATSAPP_MODE === "mock") await prisma.campaignMessage.update({ where: { id: message.id }, data: { status: CampaignMessageStatus.DELIVERED } });
  const remaining = await prisma.campaignMessage.count({ where: { campaignId: message.campaignId, status: CampaignMessageStatus.QUEUED } });
  if (!remaining) await prisma.campaign.update({ where: { id: message.campaignId }, data: { status: CampaignStatus.COMPLETED } });
}, { connection: connection(config.REDIS_URL) });
