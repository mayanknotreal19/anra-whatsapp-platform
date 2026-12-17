import type { FastifyInstance } from "fastify";
import { MessageDirection } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { SendError, sendTextToMeta } from "./send-message.js";

export async function conversationRoutes(app: FastifyInstance) {
  app.post("/conversations/:id/messages", { onRequest: [app.authenticate] }, async (request, reply) => {
    const id = z.string().uuid().safeParse((request.params as { id: string }).id);
    if (!id.success) return reply.code(404).send({ message: "Conversation not found" });
    const input = z.object({ body: z.string().trim().min(1).max(4096), requestId: z.string().uuid() }).strict().safeParse(request.body);
    if (!input.success) return reply.code(400).send({ message: "Enter a message of up to 4,096 characters." });
    const workspaceId = request.user.workspaceId;
    const conversation = await prisma.conversation.findFirst({ where: { id: id.data, workspaceId }, include: { contact: true } });
    if (!conversation) return reply.code(404).send({ message: "Conversation not found" });
    const existing = await prisma.message.findUnique({ where: { workspaceId_clientRequestId: { workspaceId, clientRequestId: input.data.requestId } } });
    if (existing) return reply.code(409).send({ message: "This request was already processed or is in progress. Check the inbox before trying again." });
    if (app.config.WHATSAPP_MODE === "live" && !app.config.WHATSAPP_LIVE_SEND_ENABLED) return reply.code(403).send({ message: "Live sending is disabled. An administrator must enable it after reviewing setup." });
    const inbound = await prisma.message.findFirst({ where: { workspaceId, conversationId: id.data, direction: MessageDirection.INBOUND, providerTimestamp: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000), lte: new Date() }, whatsappPhoneNumberId: { not: null } }, orderBy: { providerTimestamp: "desc" } });
    if (app.config.WHATSAPP_MODE === "live" && (!inbound || conversation.contact.optInStatus !== "OPTED_IN")) return reply.code(409).send({ message: "A reply requires the recipient's recorded opt-in and a WhatsApp message received within the last 24 hours." });
    const account = inbound?.whatsappPhoneNumberId ? await prisma.whatsAppAccount.findFirst({ where: { workspaceId, phoneNumberId: inbound.whatsappPhoneNumberId, verificationMode: "live", status: "CONNECTED" } }) : null;
    if (app.config.WHATSAPP_MODE === "live" && !account) return reply.code(409).send({ message: "The receiving WhatsApp account is not connected to this workspace." });
    let message;
    try { message = await prisma.message.create({ data: { workspaceId, conversationId: id.data, direction: MessageDirection.OUTBOUND, body: input.data.body, clientRequestId: input.data.requestId, deliveryStatus: app.config.WHATSAPP_MODE === "mock" ? "DEMO" : "SENDING", whatsappPhoneNumberId: account?.phoneNumberId } }); }
    catch (error) { if ((error as { code?: string }).code === "P2002") return reply.code(409).send({ message: "This request was already processed or is in progress." }); throw error; }
    if (app.config.WHATSAPP_MODE === "mock") return reply.code(201).send({ message: { id: message.id, deliveryStatus: "DEMO" } });
    try {
      const providerMessageId = await sendTextToMeta(app.config, account!, conversation.contact.phone, input.data.body);
      await prisma.message.update({ where: { id: message.id }, data: { providerMessageId, deliveryStatus: "SENT" } });
      const statuses = await prisma.whatsAppDeliveryStatus.findMany({ where: { workspaceId, phoneNumberId: account!.phoneNumberId, providerMessageId }, select: { status: true } });
      const status = ["READ", "DELIVERED", "FAILED", "SENT"].find((value) => statuses.some((item) => item.status === value)) ?? "SENT";
      if (status !== "SENT") await prisma.message.updateMany({ where: { id: message.id, deliveryStatus: "SENT" }, data: { deliveryStatus: status } });
      return reply.code(201).send({ message: { id: message.id, deliveryStatus: status } });
    } catch (error) {
      if (!(error instanceof SendError)) throw error;
      await prisma.message.update({ where: { id: message.id }, data: { deliveryStatus: error.uncertain ? "UNKNOWN" : "FAILED" } });
      return reply.code(502).send({ message: error.message });
    }
  });
  app.post("/conversations/:id/resolve", { onRequest: [app.authenticate] }, async (request, reply) => {
    const parsed = z.string().uuid().safeParse((request.params as { id: string }).id);
    if (!parsed.success) return reply.code(404).send({ message: "Conversation not found" });
    const where = { id: parsed.data, workspaceId: request.user.workspaceId };
    const result = await prisma.conversation.updateMany({ where: { ...where, status: "NEEDS_HUMAN" }, data: { status: "OPEN" } });
    if (!result.count) {
      const existing = await prisma.conversation.findFirst({ where, select: { id: true } });
      return existing ? reply.code(409).send({ message: "Conversation is not awaiting a handoff" }) : reply.code(404).send({ message: "Conversation not found" });
    }
    return { conversation: { id: parsed.data, status: "OPEN" } };
  });
  app.get("/conversations", { onRequest: [app.authenticate] }, async (request) => {
    const workspaceId = request.user.workspaceId;
    const conversations = await prisma.conversation.findMany({
      where: { workspaceId, messages: { some: { workspaceId, direction: MessageDirection.INBOUND, providerMessageId: { not: null } } } },
      orderBy: { lastInboundAt: "desc" }, take: 50,
      select: { id: true, status: true, lastInboundAt: true, contact: { select: { name: true, phone: true } }, messages: { where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 1, select: { body: true, direction: true, createdAt: true } } },
    });
    return { conversations };
  });

  app.get("/conversations/:id/messages", { onRequest: [app.authenticate] }, async (request, reply) => {
    const parsed = z.string().uuid().safeParse((request.params as { id: string }).id);
    if (!parsed.success) return reply.code(404).send({ message: "Conversation not found" });
    const workspaceId = request.user.workspaceId;
    const conversation = await prisma.conversation.findFirst({ where: { id: parsed.data, workspaceId, messages: { some: { workspaceId, direction: MessageDirection.INBOUND, providerMessageId: { not: null } } } }, select: { id: true, status: true, contact: { select: { name: true, phone: true } } } });
    if (!conversation) return reply.code(404).send({ message: "Conversation not found" });
    const messages = await prisma.message.findMany({ where: { workspaceId, conversationId: parsed.data }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, direction: true, body: true, createdAt: true, providerMessageId: true, deliveryStatus: true } });
    return { conversation, messages: messages.reverse().map(({ providerMessageId, ...message }) => ({ ...message, source: providerMessageId ? "whatsapp" : "demo_or_automation" })) };
  });
}
