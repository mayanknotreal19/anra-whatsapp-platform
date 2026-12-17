import type { FastifyInstance } from "fastify";
import { z, ZodError } from "zod";
import { CampaignMessageStatus, CampaignStatus, OptInStatus } from "@prisma/client";
import { prisma } from "../prisma.js";
import { enqueueCampaignMessage } from "./campaign-queue.js";
import { csvCell, parseContactsCsv, spreadsheetSafe } from "./csv.js";

const phone = z.string().regex(/^\+[1-9]\d{7,14}$/);
const contactSchema = z.object({ name: z.string().trim().max(100).optional(), phone, tags: z.array(z.string().trim().min(1).max(50)).max(100).default([]), optInStatus: z.nativeEnum(OptInStatus), optInSource: z.string().trim().min(1).max(100).optional() }).strict();
const campaignSchema = z.object({ name: z.string().trim().min(1).max(100), audienceTag: z.string().trim().min(1).max(50).optional(), body: z.string().trim().min(1).max(2000), scheduledAt: z.string().datetime().optional() }).strict();

const requireOwner = (role: string) => role === "OWNER" || role === "ADMIN";
export async function marketingRoutes(app: FastifyInstance) {
  // This campaign composer creates free-form broadcasts, not approved Meta templates.
  // Reject before charging the wallet or queueing any recipients in live mode.
  app.addHook("preHandler", async (request, reply) => {
    if (request.method === "POST" && request.routeOptions.url?.endsWith("/campaigns") && app.config.WHATSAPP_MODE === "live") return reply.code(409).send({ message: "Live campaigns require approved Meta templates, which are not available yet." });
  });
  app.get("/contacts", { onRequest: [app.authenticate] }, async (request) => { const query = request.query as { search?: string; tag?: string; optInStatus?: OptInStatus }; return { contacts: await prisma.contact.findMany({ where: { workspaceId: request.user.workspaceId, ...(query.tag ? { tags: { has: query.tag } } : {}), ...(query.optInStatus ? { optInStatus: query.optInStatus } : {}), ...(query.search ? { OR: [{ name: { contains: query.search, mode: "insensitive" } }, { phone: { contains: query.search } }] } : {}) }, orderBy: { createdAt: "desc" } }) }; });
  app.post("/contacts", { onRequest: [app.authenticate] }, async (request, reply) => { try { const input = contactSchema.parse(request.body); const contact = await prisma.contact.create({ data: { workspaceId: request.user.workspaceId, name: input.name, phone: input.phone, tags: input.tags, optInStatus: input.optInStatus, optInSource: input.optInSource, optInAt: input.optInStatus === OptInStatus.OPTED_IN ? new Date() : null } }); return reply.code(201).send({ contact }); } catch (error) { if (error instanceof ZodError) return reply.code(400).send({ message: "Invalid contact", issues: error.flatten() }); if ((error as { code?: string }).code === "P2002") return reply.code(409).send({ message: "A contact with this phone already exists in this workspace" }); throw error; } });
  app.put("/contacts/:id", { onRequest: [app.authenticate] }, async (request, reply) => {
    const id = z.string().uuid().safeParse((request.params as { id: string }).id);
    if (!id.success) return reply.code(404).send({ message: "Contact not found" });
    const workspaceId = request.user.workspaceId;
    const existing = await prisma.contact.findFirst({ where: { id: id.data, workspaceId } });
    if (!existing) return reply.code(404).send({ message: "Contact not found" });
    const parsed = contactSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid contact", issues: parsed.error.flatten() });
    const input = parsed.data;
    try {
      const contact = await prisma.contact.update({ where: { id: id.data, workspaceId }, data: { ...input, name: input.name || null, optInSource: input.optInSource || null, optInAt: input.optInStatus === OptInStatus.OPTED_IN && existing.optInStatus !== OptInStatus.OPTED_IN ? new Date() : existing.optInAt } });
      return { contact };
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") return reply.code(409).send({ message: "A contact with this phone already exists in this workspace" });
      if ((error as { code?: string }).code === "P2025") return reply.code(404).send({ message: "Contact not found" });
      throw error;
    }
  });
  app.delete("/contacts/:id", { onRequest: [app.authenticate] }, async (request, reply) => {
    const id = z.string().uuid().safeParse((request.params as { id: string }).id);
    if (!id.success) return reply.code(404).send({ message: "Contact not found" });
    const workspaceId = request.user.workspaceId;
    const count = await prisma.$transaction(async (tx) => {
      const removed = await tx.contact.deleteMany({ where: { id: id.data, workspaceId } });
      if (removed.count) await tx.lead.deleteMany({ where: { workspaceId, contactId: id.data } });
      return removed.count;
    });
    if (!count) return reply.code(404).send({ message: "Contact not found" });
    return reply.code(204).send();
  });
  app.post("/contacts/import", { onRequest: [app.authenticate] }, async (request, reply) => {
    const payload = z.object({ csv: z.string().min(1).max(1_000_000) }).strict().parse(request.body);
    let rows: Record<string, string>[];
    try { rows = parseContactsCsv(payload.csv).rows; }
    catch { return reply.code(400).send({ message: "Invalid CSV. Include a phone column and no more than 5,000 rows." }); }
    const report: { row: number; status: "imported" | "invalid_phone" | "duplicate" | "invalid"; message: string }[] = [];
    for (const [index, data] of rows.entries()) {
      const parsed = contactSchema.safeParse({ name: data.name ? spreadsheetSafe(data.name) : undefined, phone: data.phone, tags: data.tags ? data.tags.split("|").map((tag) => spreadsheetSafe(tag.trim())).filter(Boolean) : [], optInStatus: data.opt_in_status || "UNKNOWN", optInSource: data.opt_in_source ? spreadsheetSafe(data.opt_in_source) : undefined });
      if (!parsed.success) { const invalidPhone = parsed.error.issues.some((issue) => issue.path.includes("phone")); report.push({ row: index + 2, status: invalidPhone ? "invalid_phone" : "invalid", message: invalidPhone ? "Invalid E.164 phone" : "Invalid contact data" }); continue; }
      try { await prisma.contact.create({ data: { workspaceId: request.user.workspaceId, name: parsed.data.name, phone: parsed.data.phone, tags: parsed.data.tags, optInStatus: parsed.data.optInStatus, optInSource: parsed.data.optInSource, optInAt: parsed.data.optInStatus === OptInStatus.OPTED_IN ? new Date() : null } }); report.push({ row: index + 2, status: "imported", message: "Imported" }); }
      catch (error) { const duplicate = (error as { code?: string }).code === "P2002"; report.push({ row: index + 2, status: duplicate ? "duplicate" : "invalid", message: duplicate ? "Duplicate phone skipped" : "Could not import row" }); }
    }
    return { imported: report.filter((row) => row.status === "imported").length, report };
  });
  app.get("/flows", { onRequest: [app.authenticate] }, async (request) => ({ flows: await prisma.chatbotFlow.findMany({ where: { workspaceId: request.user.workspaceId } }) }));
  app.post("/flows", { onRequest: [app.authenticate] }, async (request, reply) => { if (!requireOwner(request.user.role)) return reply.code(403).send({ message: "Insufficient role" }); const input = z.object({ keyword: z.string().trim().min(1).max(80), replyMessage: z.string().trim().min(1).max(1000), handoff: z.boolean().default(false) }).parse(request.body); return reply.code(201).send({ flow: await prisma.chatbotFlow.create({ data: { workspaceId: request.user.workspaceId, ...input, keyword: input.keyword.toLowerCase() } }) }); });
  app.put("/flows/:id", { onRequest: [app.authenticate] }, async (request, reply) => {
    if (!requireOwner(request.user.role)) return reply.code(403).send({ message: "Insufficient role" });
    const id = z.string().uuid().safeParse((request.params as { id: string }).id);
    if (!id.success) return reply.code(404).send({ message: "Flow not found" });
    const input = z.object({ active: z.boolean().optional(), replyMessage: z.string().trim().min(1).max(1000).optional(), handoff: z.boolean().optional() }).refine((value) => Object.keys(value).length > 0).safeParse(request.body);
    if (!input.success) return reply.code(400).send({ message: "Invalid flow", issues: input.error.flatten() });
    const where = { id: id.data, workspaceId: request.user.workspaceId };
    const result = await prisma.chatbotFlow.updateMany({ where, data: input.data });
    if (!result.count) return reply.code(404).send({ message: "Flow not found" });
    return { flow: await prisma.chatbotFlow.findFirst({ where }) };
  });
  app.delete("/flows/:id", { onRequest: [app.authenticate] }, async (request, reply) => {
    if (!requireOwner(request.user.role)) return reply.code(403).send({ message: "Insufficient role" });
    const id = z.string().uuid().safeParse((request.params as { id: string }).id);
    if (!id.success) return reply.code(404).send({ message: "Flow not found" });
    const result = await prisma.chatbotFlow.deleteMany({ where: { id: id.data, workspaceId: request.user.workspaceId } });
    if (!result.count) return reply.code(404).send({ message: "Flow not found" });
    return reply.code(204).send();
  });
  app.get("/campaigns", { onRequest: [app.authenticate] }, async (request) => ({ campaigns: await prisma.campaign.findMany({ where: { workspaceId: request.user.workspaceId }, include: { _count: { select: { messages: true } } }, orderBy: { createdAt: "desc" } }) }));
  app.get("/campaigns/:id", { onRequest: [app.authenticate] }, async (request, reply) => { const campaign = await prisma.campaign.findFirst({ where: { id: (request.params as { id: string }).id, workspaceId: request.user.workspaceId }, include: { messages: { select: { status: true, errorCode: true, contactId: true } } } }); if (!campaign) return reply.code(404).send({ message: "Campaign not found" }); const counts = Object.values(CampaignMessageStatus).reduce((all, status) => ({ ...all, [status]: campaign.messages.filter((message) => message.status === status).length }), {} as Record<string, number>); return { campaign, counts }; });
  app.get("/campaigns/:id/export.csv", { onRequest: [app.authenticate] }, async (request, reply) => { const messages = await prisma.campaignMessage.findMany({ where: { campaignId: (request.params as { id: string }).id, workspaceId: request.user.workspaceId } }); return reply.type("text/csv; charset=utf-8").send("contact_id,status,error_code\n" + messages.map((message) => [message.contactId, message.status, message.errorCode ?? ""].map(csvCell).join(",")).join("\n")); });
  app.get("/handoff-settings", { onRequest: [app.authenticate] }, async (request) => ({ setting: await prisma.handoffSetting.findUnique({ where: { workspaceId: request.user.workspaceId } }) }));
  app.put("/handoff-settings", { onRequest: [app.authenticate] }, async (request, reply) => { if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can change alert settings" }); const input = z.object({ alertWhatsappNumber: phone, emailEnabled: z.boolean().default(false) }).strict().parse(request.body); return { setting: await prisma.handoffSetting.upsert({ where: { workspaceId: request.user.workspaceId }, update: input, create: { workspaceId: request.user.workspaceId, ...input } }) }; });
  app.get("/dashboard/summary", { onRequest: [app.authenticate] }, async (request) => {
    const workspaceId = request.user.workspaceId;
    const recent = { where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 5 } as const;
    const [sent, delivered, read, failed, aiReplies, handoffs, directLeads, adLeads, wallet, daily, campaigns, replies, referrals] = await Promise.all([
      prisma.campaignMessage.count({ where: { workspaceId, status: { in: [CampaignMessageStatus.SENT, CampaignMessageStatus.DELIVERED, CampaignMessageStatus.READ] } } }),
      prisma.campaignMessage.count({ where: { workspaceId, status: CampaignMessageStatus.DELIVERED } }),
      prisma.campaignMessage.count({ where: { workspaceId, status: CampaignMessageStatus.READ } }),
      prisma.campaignMessage.count({ where: { workspaceId, status: CampaignMessageStatus.FAILED } }),
      prisma.aiReplyLog.count({ where: { workspaceId } }),
      prisma.conversation.count({ where: { workspaceId, status: "NEEDS_HUMAN" } }),
      prisma.lead.count({ where: { workspaceId } }),
      prisma.adLead.count({ where: { workspaceId } }),
      prisma.wallet.findUnique({ where: { workspaceId } }),
      // Each recipient has a creation time and a current status. Bucket by the
      // creation day in India, including days with no campaign messages.
      prisma.$queryRaw<{ day: string; messages: number; delivered: number; read: number; failed: number }[]>`
        WITH days AS (
          SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date - n AS day
          FROM generate_series(0, 6) AS n
        ), messages AS (
          SELECT (("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::date AS day, status
          FROM "CampaignMessage"
          WHERE "workspaceId" = ${workspaceId}::uuid
            AND "createdAt" >= (now() AT TIME ZONE 'UTC') - interval '7 days'
        )
        SELECT to_char(days.day, 'YYYY-MM-DD') AS day,
          count(status)::int AS messages,
          count(*) FILTER (WHERE status = 'DELIVERED')::int AS delivered,
          count(*) FILTER (WHERE status = 'READ')::int AS "read",
          count(*) FILTER (WHERE status = 'FAILED')::int AS failed
        FROM days LEFT JOIN messages USING (day)
        GROUP BY days.day ORDER BY days.day
      `,
      prisma.campaign.findMany({ ...recent, select: { id: true, createdAt: true, name: true } }),
      prisma.aiReplyLog.findMany({ ...recent, select: { id: true, createdAt: true } }),
      prisma.adLead.findMany({ ...recent, select: { id: true, createdAt: true, headline: true } }),
    ]);
    const activity = [
      ...campaigns.map(({ id, createdAt, name }) => ({ id, createdAt, type: "campaign", detail: name })),
      ...replies.map(({ id, createdAt }) => ({ id, createdAt, type: "reply" })),
      ...referrals.map(({ id, createdAt, headline }) => ({ id, createdAt, type: "referral", detail: headline })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, recent.take);
    return { sent, delivered, read, failed, aiReplies, handoffs, leads: directLeads + adLeads, walletBalanceMinorUnits: wallet?.balanceMinorUnits ?? 0, daily, activity };
  });
  app.get("/ad-leads", { onRequest: [app.authenticate] }, async (request) => ({ leads: await prisma.adLead.findMany({ where: { workspaceId: request.user.workspaceId }, include: { contact: { select: { name: true, phone: true } } }, orderBy: { updatedAt: "desc" } }) }));
  app.get("/leads", { onRequest: [app.authenticate] }, async (request) => {
    const workspaceId = request.user.workspaceId;
    const leads = await prisma.lead.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" } });
    const contacts = await prisma.contact.findMany({ where: { workspaceId, id: { in: leads.map((lead) => lead.contactId) } }, select: { id: true, name: true, phone: true } });
    const byId = new Map(contacts.map((contact) => [contact.id, contact]));
    return { leads: leads.map((lead) => ({ ...lead, contact: byId.get(lead.contactId) ?? null })) };
  });
  app.get("/handoff-alerts", { onRequest: [app.authenticate] }, async (request) => ({ alerts: await prisma.conversation.findMany({ where: { workspaceId: request.user.workspaceId, status: "NEEDS_HUMAN" }, include: { contact: { select: { name: true, phone: true } } }, orderBy: { updatedAt: "desc" }, take: 10 }) }));
  app.get("/wallet", { onRequest: [app.authenticate] }, async (request) => { const workspaceId = request.user.workspaceId; const wallet = await prisma.wallet.upsert({ where: { workspaceId }, update: {}, create: { workspaceId } }); return { wallet, transactions: await prisma.walletTransaction.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 50 }) }; });
  app.post("/campaigns", { onRequest: [app.authenticate] }, async (request, reply) => { if (!requireOwner(request.user.role)) return reply.code(403).send({ message: "Insufficient role" }); const input = campaignSchema.parse(request.body); const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null; if (scheduledAt && scheduledAt <= new Date()) return reply.code(400).send({ message: "Schedule time must be in the future" }); const contacts = await prisma.contact.findMany({ where: { workspaceId: request.user.workspaceId, optInStatus: OptInStatus.OPTED_IN, ...(input.audienceTag ? { tags: { has: input.audienceTag } } : {}) } }); const cost = contacts.length * app.config.MESSAGE_PRICE_MINOR_UNITS; const wallet = await prisma.wallet.upsert({ where: { workspaceId: request.user.workspaceId }, update: {}, create: { workspaceId: request.user.workspaceId } }); if (wallet.balanceMinorUnits < cost) return reply.code(402).send({ message: "Insufficient wallet balance" }); const campaign = await prisma.$transaction(async (tx) => { const created = await tx.campaign.create({ data: { workspaceId: request.user.workspaceId, name: input.name, audienceTag: input.audienceTag, body: input.body, scheduledAt, status: scheduledAt ? CampaignStatus.SCHEDULED : CampaignStatus.SENDING } }); await tx.campaignMessage.createMany({ data: contacts.map((contact) => ({ workspaceId: request.user.workspaceId, campaignId: created.id, contactId: contact.id, status: CampaignMessageStatus.QUEUED })) }); await tx.wallet.update({ where: { id: wallet.id }, data: { balanceMinorUnits: { decrement: cost } } }); if (cost) await tx.walletTransaction.create({ data: { workspaceId: request.user.workspaceId, amountMinorUnits: -cost, type: "CAMPAIGN_DEBIT", reference: created.id } }); return created; }); const messages = await prisma.campaignMessage.findMany({ where: { campaignId: campaign.id }, select: { id: true } }); await Promise.all(messages.map((message) => enqueueCampaignMessage(message.id, app.config.REDIS_URL, scheduledAt))); return reply.code(201).send({ campaign, audienceCount: contacts.length }); });
}
