import type { FastifyInstance } from "fastify";
import { z, ZodError } from "zod";
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "../prisma.js";
import { encryptSecret } from "./crypto.js";
import { enqueueWebhookEvent } from "./queue.js";
import { getWebhookChanges, isFreshWebhookPayload, verifyMetaSignature } from "./webhook.js";

const accountSchema = z.object({ phoneNumberId: z.string().trim().regex(/^\d{1,100}$/), wabaId: z.string().trim().min(1).max(100), accessToken: z.string().trim().min(10).max(4096) }).strict();
const verificationSchema = z.object({ "hub.mode": z.literal("subscribe"), "hub.verify_token": z.string(), "hub.challenge": z.string() });
const metaPhoneSchema = z.object({ id: z.string(), display_phone_number: z.string().nullish(), verified_name: z.string().nullish(), name_status: z.string().nullish(), code_verification_status: z.string().nullish(), status: z.string().nullish() });
const accountSelect = { phoneNumberId: true, wabaId: true, status: true, verificationMode: true, displayPhoneNumber: true, verifiedName: true, nameStatus: true, codeVerificationStatus: true, metaStatus: true, updatedAt: true } as const;

export async function whatsappRoutes(app: FastifyInstance) {
  app.get("/account", { onRequest: [app.authenticate] }, async (request) => ({ account: await prisma.whatsAppAccount.findFirst({ where: { workspaceId: request.user.workspaceId }, select: accountSelect }) }));

  app.put("/account", { onRequest: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can update WhatsApp settings" });
    try {
      const input = accountSchema.parse(request.body);
      const workspaceId = request.user.workspaceId;
      const existing = await prisma.whatsAppAccount.findUnique({ where: { phoneNumberId: input.phoneNumberId }, select: { workspaceId: true } });
      if (existing && existing.workspaceId !== workspaceId) return reply.code(409).send({ message: "This phone number is already connected to another workspace" });

      let metadata: z.infer<typeof metaPhoneSchema> | undefined;
      if (app.config.WHATSAPP_MODE === "live") {
        const url = new URL(`https://graph.facebook.com/${app.config.META_GRAPH_API_VERSION}/${encodeURIComponent(input.phoneNumberId)}`);
        url.searchParams.set("fields", "id,display_phone_number,verified_name,name_status,code_verification_status,status");
        let response: Response;
        try { response = await fetch(url, { headers: { Authorization: `Bearer ${input.accessToken}` }, signal: AbortSignal.timeout(10_000), redirect: "error" }); }
        catch { return reply.code(502).send({ message: "Could not reach Meta to verify the WhatsApp number. Please try again." }); }
        if (!response.ok) {
          if ([400, 401, 403, 404].includes(response.status)) return reply.code(400).send({ message: "Meta rejected the phone number ID or access token. Check the details and permissions, then try again." });
          return reply.code(502).send({ message: "Meta could not verify the WhatsApp number right now. Please try again." });
        }
        const parsed = metaPhoneSchema.safeParse(await response.json().catch(() => null));
        if (!parsed.success || parsed.data.id !== input.phoneNumberId) return reply.code(502).send({ message: "Meta returned an invalid phone number verification response." });
        metadata = parsed.data;
      }
      const encrypted = encryptSecret(input.accessToken, app.config.TOKEN_ENCRYPTION_KEY);
      const values = { wabaId: input.wabaId, encryptedAccessToken: encrypted.ciphertext, tokenIv: encrypted.iv, tokenAuthTag: encrypted.authTag, status: "CONNECTED", verificationMode: app.config.WHATSAPP_MODE, displayPhoneNumber: metadata?.display_phone_number ?? null, verifiedName: metadata?.verified_name ?? null, nameStatus: metadata?.name_status ?? null, codeVerificationStatus: metadata?.code_verification_status ?? null, metaStatus: metadata?.status ?? null };
      // The compound key prevents an upsert from ever changing another workspace's account.
      const account = await prisma.whatsAppAccount.upsert({ where: { workspaceId_phoneNumberId: { workspaceId, phoneNumberId: input.phoneNumberId } }, update: values, create: { workspaceId, phoneNumberId: input.phoneNumberId, ...values }, select: accountSelect });
      return reply.send({ account });
    } catch (error) {
      if (error instanceof ZodError) return reply.code(400).send({ message: "Invalid WhatsApp account details", issues: error.flatten() });
      if ((error as { code?: string }).code === "P2002") return reply.code(409).send({ message: "This phone number is already connected to another workspace" });
      throw error;
    }
  });

  app.get("/webhook", async (request, reply) => {
    const result = verificationSchema.safeParse(request.query);
    if (!result.success || !app.config.META_WEBHOOK_VERIFY_TOKEN || result.data["hub.verify_token"] !== app.config.META_WEBHOOK_VERIFY_TOKEN) return reply.code(403).send({ message: "Webhook verification failed" });
    return reply.type("text/plain").send(result.data["hub.challenge"]);
  });

  app.post("/webhook", { config: { rawBody: true, rateLimit: { max: 500, timeWindow: "1 minute" } } }, async (request, reply) => {
    const rawBody = request.rawBody ? Buffer.from(request.rawBody) : undefined;
    const signature = request.headers["x-hub-signature-256"];
    if (!rawBody || !verifyMetaSignature(rawBody, typeof signature === "string" ? signature : undefined, app.config.META_APP_SECRET)) return reply.code(401).send({ message: "Invalid webhook signature" });
    if (!isFreshWebhookPayload(request.body)) return reply.code(400).send({ message: "Malformed or stale webhook payload" });
    const changes = getWebhookChanges(request.body);
    if (!changes.length) return reply.code(200).send();
    const accounts = await prisma.whatsAppAccount.findMany({ where: { phoneNumberId: { in: [...new Set(changes.map((change) => change.phoneNumberId))] } }, select: { phoneNumberId: true, workspaceId: true } });
    const owners = new Map(accounts.map((account) => [account.phoneNumberId, account.workspaceId]));
    const byWorkspace = new Map<string, typeof changes>();
    for (const change of changes) {
      const workspaceId = owners.get(change.phoneNumberId);
      if (!workspaceId) continue;
      const group = byWorkspace.get(workspaceId) ?? [];
      group.push(change);
      byWorkspace.set(workspaceId, group);
    }
    const hash = createHash("sha256").update(rawBody).digest("hex");
    // Before workspace partitioning, the raw-body hash alone was the event key.
    // Honor those records on retries while still delivering to other workspaces.
    const legacyEvent = await prisma.webhookEvent.findUnique({ where: { eventKey: hash }, select: { id: true, workspaceId: true, processedAt: true } });
    for (const [workspaceId, group] of byWorkspace) {
      if (legacyEvent?.workspaceId === workspaceId) {
        if (!legacyEvent.processedAt) await enqueueWebhookEvent(legacyEvent.id, app.config.REDIS_URL);
        continue;
      }
      const eventKey = `${hash}:${workspaceId}`;
      const payload = { entry: group.map(({ entryId, change }) => ({ ...(entryId ? { id: entryId } : {}), changes: [change] })) } as Prisma.InputJsonObject;
      let event: { id: string; processedAt: Date | null };
      try { event = await prisma.webhookEvent.create({ data: { workspaceId, eventKey, payload }, select: { id: true, processedAt: true } }); }
      catch (error) {
        if ((error as { code?: string }).code !== "P2002") throw error;
        const existing = await prisma.webhookEvent.findUnique({ where: { eventKey }, select: { id: true, processedAt: true } });
        if (!existing) throw error;
        event = existing;
      }
      // Retry enqueue after a transient Redis failure; BullMQ's job ID prevents duplicates.
      if (!event.processedAt) await enqueueWebhookEvent(event.id, app.config.REDIS_URL);
    }
    return reply.code(200).send();
  });
}
