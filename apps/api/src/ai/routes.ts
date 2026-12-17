import type { FastifyInstance } from "fastify";
import { z, ZodError } from "zod";
import { prisma } from "../prisma.js";
import { AiAgentService } from "./service.js";

const knowledgeSchema = z.object({ content: z.string().trim().min(1).max(50_000) }).strict();
const agentConfigSchema = z.object({ active: z.boolean(), systemInstructions: z.string().trim().min(20).max(4000) }).strict();
const demoChatSchema = z.object({ phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/), message: z.string().trim().min(1).max(2000) }).strict();

export async function aiRoutes(app: FastifyInstance) {
  const agent = new AiAgentService(prisma, app.config);
  app.get("/agent/actions", { onRequest: [app.authenticate] }, async (request) => ({ actions: await prisma.pendingAiAction.findMany({ where: { workspaceId: request.user.workspaceId, status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 100 }) }));
  app.post("/agent/actions/:id/confirm", { onRequest: [app.authenticate], config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (!["OWNER", "ADMIN"].includes(request.user.role)) return reply.code(403).send({ message: "Only owners and admins can approve AI actions" });
    const id = z.string().uuid().safeParse((request.params as { id: string }).id);
    if (!id.success || !(await agent.confirmAction(request.user.workspaceId, id.data))) return reply.code(404).send({ message: "Pending action not found" });
    return { confirmed: true };
  });
  app.get("/knowledge", { onRequest: [app.authenticate] }, async (request) => { const document = await prisma.knowledgeDocument.findUnique({ where: { workspaceId: request.user.workspaceId }, select: { content: true, updatedAt: true, _count: { select: { chunks: true } } } }); return { document: document && { content: document.content, updatedAt: document.updatedAt, chunkCount: document._count.chunks } }; });
  app.put("/knowledge", { onRequest: [app.authenticate] }, async (request, reply) => { if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can change knowledge" }); try { const { content } = knowledgeSchema.parse(request.body); const result = await agent.saveKnowledge(request.user.workspaceId, content); return { document: { content: result.document.content, updatedAt: result.document.updatedAt, chunkCount: result.chunkCount } }; } catch (error) { if (error instanceof ZodError) return reply.code(400).send({ message: "Knowledge must be between 1 and 50,000 characters" }); throw error; } });
  app.get("/agent", { onRequest: [app.authenticate] }, async (request) => ({ config: await prisma.agentConfig.upsert({ where: { workspaceId: request.user.workspaceId }, update: {}, create: { workspaceId: request.user.workspaceId } }) }));
  app.put("/agent", { onRequest: [app.authenticate] }, async (request, reply) => { if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can configure the AI agent" }); try { const input = agentConfigSchema.parse(request.body); return { config: await prisma.agentConfig.upsert({ where: { workspaceId: request.user.workspaceId }, update: input, create: { workspaceId: request.user.workspaceId, ...input } }) }; } catch (error) { if (error instanceof ZodError) return reply.code(400).send({ message: "Invalid agent configuration" }); throw error; } });
  app.post("/agent/demo-chat", { onRequest: [app.authenticate], config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request, reply) => { try { return await agent.reply(request.user.workspaceId, demoChatSchema.parse(request.body).phone, demoChatSchema.parse(request.body).message); } catch (error) { if (error instanceof ZodError) return reply.code(400).send({ message: "Invalid demo message" }); if (error instanceof Error && error.message.includes("wallet")) return reply.code(402).send({ message: error.message }); throw error; } });
  app.get("/analytics/ai", { onRequest: [app.authenticate] }, async (request) => { const workspaceId = request.user.workspaceId; const [count, costs] = await Promise.all([prisma.aiReplyLog.count({ where: { workspaceId } }), prisma.aiReplyLog.aggregate({ where: { workspaceId }, _sum: { costMinorUnits: true } })]); return { aiReplies: count, costMinorUnits: costs._sum.costMinorUnits ?? 0 }; });
}
