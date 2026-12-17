import type { FastifyInstance } from "fastify";
import { z, ZodError } from "zod";
import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "../prisma.js";
import { decryptSecret, encryptSecret } from "./crypto.js";
import { enqueueWebhookEvent } from "./queue.js";
import { getWebhookChanges, isFreshWebhookPayload, verifyMetaSignature } from "./webhook.js";
import { completeMetaSignup, listApprovedTemplates, MetaSignupError, subscribeAccountWebhook, verifyAccountPhone } from "./meta-signup.js";
import { closeSignupStateStore, consumeSignupState, issueSignupState, type SignupMode } from "./signup-state.js";

const metaId = z.string().trim().regex(/^\d{1,100}$/);
const accountSchema = z.object({ phoneNumberId: metaId, wabaId: metaId, accessToken: z.string().trim().min(10).max(4096) }).strict();
const verificationSchema = z.object({ "hub.mode": z.literal("subscribe"), "hub.verify_token": z.string(), "hub.challenge": z.string() });
const accountSelect = { phoneNumberId: true, wabaId: true, status: true, verificationMode: true, displayPhoneNumber: true, verifiedName: true, nameStatus: true, codeVerificationStatus: true, metaStatus: true, updatedAt: true } as const;
type PublicAccount = Prisma.WhatsAppAccountGetPayload<{ select: typeof accountSelect }>;
const publicAccount = (account: PublicAccount) => ({ phoneNumberId: account.phoneNumberId, wabaId: account.wabaId, status: account.status, verificationMode: account.verificationMode, displayPhoneNumber: account.displayPhoneNumber, verifiedName: account.verifiedName, nameStatus: account.nameStatus, codeVerificationStatus: account.codeVerificationStatus, metaStatus: account.metaStatus, updatedAt: account.updatedAt });
const verifiedStatus = (status: string | null | undefined) => status === "CONNECTED" ? "CONNECTED" : status && ["BANNED", "DELETED", "DISCONNECTED", "FLAGGED", "MIGRATED", "RATE_LIMITED", "RESTRICTED"].includes(status) ? "NEEDS_ATTENTION" : "VERIFIED_ACCESS";
const stateSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const completionSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("mock"), state: stateSchema }).strict(),
  z.object({ mode: z.literal("live"), state: stateSchema, code: z.string().min(1).max(4096), phoneNumberId: metaId, wabaId: metaId, pin: z.string().regex(/^\d{6}$/), event: z.literal("FINISH") }).strict(),
]);

function signupMode(app: FastifyInstance): "mock" | "live" | "disabled" {
  const mode = app.config.META_EMBEDDED_SIGNUP_MODE ?? (app.config.WHATSAPP_MODE === "mock" ? "mock" : "disabled");
  if (mode === "mock" && app.config.WHATSAPP_MODE !== "mock") return "disabled";
  if (mode === "live" && (app.config.WHATSAPP_MODE !== "live" || !app.config.META_APP_ID || !app.config.META_LOGIN_CONFIG_ID || !app.config.META_APP_SECRET || !app.config.META_WEBHOOK_VERIFY_TOKEN)) return "disabled";
  return mode;
}

export async function whatsappRoutes(app: FastifyInstance) {
  app.addHook("onClose", async () => { closeSignupStateStore(); });
  app.get("/templates", { onRequest: [app.authenticate] }, async (request, reply) => {
    if (app.config.WHATSAPP_MODE === "mock") return { mode: "mock", templates: [], hasMore: false };
    const account = await prisma.whatsAppAccount.findFirst({ where: { workspaceId: request.user.workspaceId, verificationMode: "live", status: "CONNECTED" }, orderBy: { updatedAt: "desc" } });
    if (!account) return reply.code(404).send({ message: "Connect a verified WhatsApp account in Settings first." });
    try {
      const token = decryptSecret({ ciphertext: account.encryptedAccessToken, iv: account.tokenIv, authTag: account.tokenAuthTag }, app.config.TOKEN_ENCRYPTION_KEY);
      return { mode: "live", ...await listApprovedTemplates(app.config.META_GRAPH_API_VERSION, account.wabaId, token) };
    } catch (error) {
      if (error instanceof MetaSignupError) return reply.code(error.statusCode).send({ message: error.message });
      return reply.code(502).send({ message: "Could not read templates. Check the connected account." });
    }
  });
  app.get("/account", { onRequest: [app.authenticate] }, async (request) => {
    const account = await prisma.whatsAppAccount.findFirst({ where: { workspaceId: request.user.workspaceId }, orderBy: { updatedAt: "desc" }, select: { ...accountSelect, encryptedAccessToken: true, tokenIv: true, tokenAuthTag: true } });
    if (!account) return { account: null };
    const result = publicAccount(account);
    if (account.verificationMode !== "live") return { account: result };
    // Never call Meta in demo mode, and do not claim an old account is verified.
    if (app.config.WHATSAPP_MODE !== "live") return { account: { ...result, status: "VERIFICATION_UNAVAILABLE" } };
    try {
      const token = decryptSecret({ ciphertext: account.encryptedAccessToken, iv: account.tokenIv, authTag: account.tokenAuthTag }, app.config.TOKEN_ENCRYPTION_KEY);
      const phone = await verifyAccountPhone(app.config.META_GRAPH_API_VERSION, account.wabaId, account.phoneNumberId, token);
      return { account: { ...result, status: verifiedStatus(phone.status), displayPhoneNumber: phone.display_phone_number ?? null, verifiedName: phone.verified_name ?? null, nameStatus: phone.name_status ?? null, codeVerificationStatus: phone.code_verification_status ?? null, metaStatus: phone.status ?? null } };
    } catch (error) {
      return { account: { ...result, status: error instanceof MetaSignupError && error.statusCode === 400 ? "NEEDS_ATTENTION" : "VERIFICATION_UNAVAILABLE" } };
    }
  });

  app.put("/account", { onRequest: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can update WhatsApp settings" });
    try {
      const input = accountSchema.parse(request.body);
      const workspaceId = request.user.workspaceId;
      const existing = await prisma.whatsAppAccount.findUnique({ where: { phoneNumberId: input.phoneNumberId }, select: { workspaceId: true } });
      if (existing && existing.workspaceId !== workspaceId) return reply.code(409).send({ message: "This phone number is already connected to another workspace" });

      let metadata: Awaited<ReturnType<typeof verifyAccountPhone>> | undefined;
      if (app.config.WHATSAPP_MODE === "live") {
        metadata = await verifyAccountPhone(app.config.META_GRAPH_API_VERSION, input.wabaId, input.phoneNumberId, input.accessToken);
        await subscribeAccountWebhook(app.config.META_GRAPH_API_VERSION, input.wabaId, input.accessToken);
      }
      const encrypted = encryptSecret(input.accessToken, app.config.TOKEN_ENCRYPTION_KEY);
      const status = app.config.WHATSAPP_MODE === "mock" ? "DEMO" : verifiedStatus(metadata?.status);
      const values = { wabaId: input.wabaId, encryptedAccessToken: encrypted.ciphertext, tokenIv: encrypted.iv, tokenAuthTag: encrypted.authTag, status, verificationMode: app.config.WHATSAPP_MODE, displayPhoneNumber: metadata?.display_phone_number ?? null, verifiedName: metadata?.verified_name ?? null, nameStatus: metadata?.name_status ?? null, codeVerificationStatus: metadata?.code_verification_status ?? null, metaStatus: metadata?.status ?? null };
      // The compound key prevents an upsert from ever changing another workspace's account.
      const account = await prisma.whatsAppAccount.upsert({ where: { workspaceId_phoneNumberId: { workspaceId, phoneNumberId: input.phoneNumberId } }, update: values, create: { workspaceId, phoneNumberId: input.phoneNumberId, ...values }, select: accountSelect });
      return reply.send({ account: publicAccount(account) });
    } catch (error) {
      if (error instanceof ZodError) return reply.code(400).send({ message: "Invalid WhatsApp account details", issues: error.flatten() });
      if (error instanceof MetaSignupError) return reply.code(error.statusCode).send({ message: error.message });
      if ((error as { code?: string }).code === "P2002") return reply.code(409).send({ message: "This phone number is already connected to another workspace" });
      throw error;
    }
  });

  app.get("/embedded-signup/config", { onRequest: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can connect WhatsApp" });
    const mode = signupMode(app);
    return { mode, ...(mode === "live" ? { appId: app.config.META_APP_ID, configId: app.config.META_LOGIN_CONFIG_ID, graphVersion: app.config.META_EMBEDDED_SIGNUP_GRAPH_VERSION } : {}) };
  });

  app.post("/embedded-signup/start", { onRequest: [app.authenticate], config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can connect WhatsApp" });
    const mode = signupMode(app);
    if (mode === "disabled") return reply.code(503).send({ message: "Guided setup is not configured. Use manual setup or contact your administrator." });
    try { return { mode, state: await issueSignupState(app.config.REDIS_URL, { userId: request.user.sub, workspaceId: request.user.workspaceId, mode }) }; }
    catch { return reply.code(503).send({ message: "Could not start a secure setup session. Please try again." }); }
  });

  app.post("/embedded-signup/cancel", { onRequest: [app.authenticate] }, async (request, reply) => {
    if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can connect WhatsApp" });
    const parsed = z.object({ state: stateSchema, mode: z.enum(["mock", "live"]) }).strict().safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid setup session" });
    try { await consumeSignupState(app.config.REDIS_URL, parsed.data.state, { userId: request.user.sub, workspaceId: request.user.workspaceId, mode: parsed.data.mode }); }
    catch { return reply.code(503).send({ message: "Could not cancel the setup session. It will expire automatically." }); }
    return reply.code(204).send();
  });

  app.post("/embedded-signup/complete", { onRequest: [app.authenticate], config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    if (request.user.role !== "OWNER") return reply.code(403).send({ message: "Only workspace owners can connect WhatsApp" });
    const parsed = completionSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid setup response. Start again and complete every step." });
    const input = parsed.data;
    const mode = signupMode(app);
    if (mode === "disabled" || input.mode !== mode) return reply.code(400).send({ message: "This setup session is no longer available. Start again." });
    const workspaceId = request.user.workspaceId;
    try {
      const consumed = await consumeSignupState(app.config.REDIS_URL, input.state, { userId: request.user.sub, workspaceId, mode: mode as SignupMode });
      if (!consumed) return reply.code(400).send({ message: "The setup session expired or was already used. Start again." });
      if (input.mode === "mock") {
        const existingLive = await prisma.whatsAppAccount.findFirst({ where: { workspaceId, verificationMode: "live" }, select: { id: true } });
        if (existingLive) return reply.code(409).send({ message: "A live account is already connected. Demo setup cannot replace it." });
        const digest = createHash("sha256").update(workspaceId).digest("hex");
        const phoneNumberId = (BigInt(`0x${digest.slice(0, 15)}`) + 1000000000000000000n).toString();
        const wabaId = (BigInt(`0x${digest.slice(15, 30)}`) + 2000000000000000000n).toString();
        const existing = await prisma.whatsAppAccount.findUnique({ where: { phoneNumberId }, select: { workspaceId: true } });
        if (existing && existing.workspaceId !== workspaceId) return reply.code(409).send({ message: "Demo number is already connected to another workspace." });
        const encrypted = encryptSecret(`demo:${randomBytes(32).toString("hex")}`, app.config.TOKEN_ENCRYPTION_KEY);
        const values = { wabaId, encryptedAccessToken: encrypted.ciphertext, tokenIv: encrypted.iv, tokenAuthTag: encrypted.authTag, status: "DEMO", verificationMode: "mock", displayPhoneNumber: null, verifiedName: null, nameStatus: null, codeVerificationStatus: null, metaStatus: null };
        const account = await prisma.whatsAppAccount.upsert({ where: { workspaceId_phoneNumberId: { workspaceId, phoneNumberId } }, update: values, create: { workspaceId, phoneNumberId, ...values }, select: accountSelect });
        return { account: publicAccount(account), message: "Demo setup complete. No Meta account was connected." };
      }
      const existing = await prisma.whatsAppAccount.findUnique({ where: { phoneNumberId: input.phoneNumberId }, select: { workspaceId: true } });
      if (existing && existing.workspaceId !== workspaceId) return reply.code(409).send({ message: "This phone number is already connected to another workspace." });
      const result = await completeMetaSignup(app.config, input);
      const encrypted = encryptSecret(result.accessToken, app.config.TOKEN_ENCRYPTION_KEY);
      const values = { wabaId: input.wabaId, encryptedAccessToken: encrypted.ciphertext, tokenIv: encrypted.iv, tokenAuthTag: encrypted.authTag, status: "CONNECTED", verificationMode: "live", displayPhoneNumber: result.phone.display_phone_number ?? null, verifiedName: result.phone.verified_name ?? null, nameStatus: result.phone.name_status ?? null, codeVerificationStatus: result.phone.code_verification_status ?? null, metaStatus: result.phone.status ?? null };
      const account = await prisma.whatsAppAccount.upsert({ where: { workspaceId_phoneNumberId: { workspaceId, phoneNumberId: input.phoneNumberId } }, update: values, create: { workspaceId, phoneNumberId: input.phoneNumberId, ...values }, select: accountSelect });
      return { account: publicAccount(account), message: "Meta verified the account and completed setup." };
    } catch (error) {
      if (error instanceof MetaSignupError) return reply.code(error.statusCode).send({ message: `${error.message} Start a new setup session to retry.` });
      if ((error as { code?: string }).code === "P2002") return reply.code(409).send({ message: "This phone number is already connected to another workspace." });
      return reply.code(503).send({ message: "Could not complete setup. Start again or use manual setup." });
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
