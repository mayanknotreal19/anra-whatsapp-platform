import type { FastifyInstance } from "fastify";
import { MessageDirection } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma.js";

export async function conversationRoutes(app: FastifyInstance) {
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
    const messages = await prisma.message.findMany({ where: { workspaceId, conversationId: parsed.data }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, direction: true, body: true, createdAt: true, providerMessageId: true } });
    return { conversation, messages: messages.reverse().map(({ providerMessageId, ...message }) => ({ ...message, source: providerMessageId ? "whatsapp" : "demo_or_automation" })) };
  });
}
