import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { ConversationStatus, MessageDirection } from "@prisma/client";
import { prisma } from "../prisma.js";
import { AiAgentService } from "../ai/service.js";
import type { AppConfig } from "../config.js";
import { getWebhookChanges } from "./webhook.js";

type WebhookJob = { eventId: string };
const queueName = "whatsapp-webhook-events";
let queue: Queue<WebhookJob> | undefined;
const connection = (redisUrl: string) => new Redis(redisUrl, { maxRetriesPerRequest: null });

export const enqueueWebhookEvent = async (eventId: string, redisUrl: string) => {
  queue ??= new Queue<WebhookJob>(queueName, { connection: connection(redisUrl) });
  await queue.add("process", { eventId }, { jobId: eventId, attempts: 4, backoff: { type: "exponential", delay: 1000 }, removeOnComplete: 1000, removeOnFail: 1000 });
};

export async function processWebhookEvent(eventId: string, config: AppConfig) {
  const event = await prisma.webhookEvent.findUnique({ where: { id: eventId } });
  if (!event || event.processedAt) return;
  const changes = getWebhookChanges(event.payload);
  const accounts = await prisma.whatsAppAccount.findMany({ where: { workspaceId: event.workspaceId, phoneNumberId: { in: [...new Set(changes.map((change) => change.phoneNumberId))] } }, select: { phoneNumberId: true } });
  const allowed = new Set(accounts.map((account) => account.phoneNumberId));
  const agent = new AiAgentService(prisma, config);
  for (const [changeIndex, change] of changes.entries()) {
    if (!allowed.has(change.phoneNumberId)) continue;
    for (const [messageIndex, message] of change.messages.entries()) {
      if (typeof message.from !== "string" || !message.from.trim()) continue;
      const phone = message.from.startsWith("+") ? message.from : `+${message.from}`;
      const text = typeof message.text?.body === "string" ? message.text.body.trim().slice(0, 2000) : "";
      const type = typeof message.type === "string" && /^[a-z_]{1,40}$/.test(message.type) ? message.type.replaceAll("_", " ") : "non-text";
      const body = text || `[${type} message]`;
      const providerMessageId = typeof message.id === "string" && message.id ? message.id : `webhook:${event.id}:${changeIndex}:${messageIndex}`;
      const contact = await prisma.contact.upsert({ where: { workspaceId_phone: { workspaceId: event.workspaceId, phone } }, update: {}, create: { workspaceId: event.workspaceId, phone } });
      if (typeof message.referral?.source_id === "string" && message.referral.source_id) await prisma.adLead.upsert({ where: { workspaceId_contactId_sourceAdId: { workspaceId: event.workspaceId, contactId: contact.id, sourceAdId: message.referral.source_id } }, update: { sourceUrl: message.referral.source_url, headline: message.referral.headline }, create: { workspaceId: event.workspaceId, contactId: contact.id, sourceAdId: message.referral.source_id, sourceUrl: message.referral.source_url, headline: message.referral.headline } });
      const conversation = await prisma.conversation.upsert({ where: { workspaceId_contactId: { workspaceId: event.workspaceId, contactId: contact.id } }, update: { lastInboundAt: new Date() }, create: { workspaceId: event.workspaceId, contactId: contact.id, lastInboundAt: new Date() } });
      const providerTimestamp = message.timestamp && /^\d{1,12}$/.test(message.timestamp) ? new Date(Number(message.timestamp) * 1000) : undefined;
      try { await prisma.message.create({ data: { workspaceId: event.workspaceId, conversationId: conversation.id, direction: MessageDirection.INBOUND, body, providerMessageId, providerTimestamp, whatsappPhoneNumberId: change.phoneNumberId } }); }
      catch (error) { if ((error as { code?: string }).code === "P2002") continue; throw error; }
      // Non-text messages are visible in the inbox but cannot trigger text flows or AI.
      if (!text) continue;
      const flow = await prisma.chatbotFlow.findFirst({ where: { workspaceId: event.workspaceId, active: true, keyword: { equals: text.toLowerCase(), mode: "insensitive" } } });
      if (flow) {
        await prisma.message.create({ data: { workspaceId: event.workspaceId, conversationId: conversation.id, direction: MessageDirection.OUTBOUND, body: flow.replyMessage } });
        if (flow.handoff) {
          await prisma.conversation.update({ where: { id: conversation.id }, data: { status: ConversationStatus.NEEDS_HUMAN } });
          const setting = await prisma.handoffSetting.findUnique({ where: { workspaceId: event.workspaceId } });
          if (setting) {
            const alert = await prisma.contact.upsert({ where: { workspaceId_phone: { workspaceId: event.workspaceId, phone: setting.alertWhatsappNumber } }, update: {}, create: { workspaceId: event.workspaceId, phone: setting.alertWhatsappNumber, name: "Handoff alerts" } });
            const alertConversation = await prisma.conversation.upsert({ where: { workspaceId_contactId: { workspaceId: event.workspaceId, contactId: alert.id } }, update: {}, create: { workspaceId: event.workspaceId, contactId: alert.id } });
            await prisma.message.create({ data: { workspaceId: event.workspaceId, conversationId: alertConversation.id, direction: MessageDirection.OUTBOUND, body: `Human handoff requested for ${phone}` } });
          }
        }
      } else await agent.reply(event.workspaceId, phone, text, { inboundRecorded: true });
    }
    for (const status of change.statuses) {
      if (!status.id || !status.timestamp || !["sent", "delivered", "read", "failed"].includes(status.status ?? "")) continue;
      const eventTimestamp = new Date(Number(status.timestamp) * 1000);
      if (Number.isNaN(eventTimestamp.getTime())) continue;
      const value = status.status!.toUpperCase();
      await prisma.whatsAppDeliveryStatus.upsert({ where: { workspaceId_providerMessageId_status_eventTimestamp: { workspaceId: event.workspaceId, providerMessageId: status.id, status: value, eventTimestamp } }, create: { workspaceId: event.workspaceId, phoneNumberId: change.phoneNumberId, providerMessageId: status.id, status: value, eventTimestamp }, update: {} });
      const previous = value === "READ" ? ["SENDING", "SENT", "DELIVERED"] : value === "DELIVERED" ? ["SENDING", "SENT"] : value === "SENT" ? ["SENDING"] : ["SENDING", "SENT"];
      await prisma.message.updateMany({ where: { workspaceId: event.workspaceId, whatsappPhoneNumberId: change.phoneNumberId, providerMessageId: status.id, direction: MessageDirection.OUTBOUND, deliveryStatus: { in: previous } }, data: { deliveryStatus: value } });
    }
  }
  await prisma.webhookEvent.update({ where: { id: event.id }, data: { processedAt: new Date() } });
}

export const startWebhookWorker = (redisUrl: string, config: AppConfig) => new Worker<WebhookJob>(queueName, (job) => processWebhookEvent(job.data.eventId, config), { connection: connection(redisUrl) });
