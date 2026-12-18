import Fastify from "fastify";
import rawBody from "fastify-raw-body";
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";

const mocks = vi.hoisted(() => ({ accountFindFirst: vi.fn(), accountFindUnique: vi.fn(), accountFindMany: vi.fn(), accountUpsert: vi.fn(), eventCreate: vi.fn(), eventFindUnique: vi.fn(), enqueue: vi.fn() }));
vi.mock("../src/prisma.js", () => ({ prisma: { whatsAppAccount: { findFirst: mocks.accountFindFirst, findUnique: mocks.accountFindUnique, findMany: mocks.accountFindMany, upsert: mocks.accountUpsert }, webhookEvent: { create: mocks.eventCreate, findUnique: mocks.eventFindUnique } } }));
vi.mock("../src/whatsapp/queue.js", () => ({ enqueueWebhookEvent: mocks.enqueue }));
import { whatsappRoutes } from "../src/whatsapp/routes.js";
import { encryptSecret } from "../src/whatsapp/crypto.js";

const workspaceId = "00000000-0000-0000-0000-000000000001";
const otherWorkspace = "00000000-0000-0000-0000-000000000002";
const input = { phoneNumberId: "12345", wabaId: "67890", accessToken: "access-token-value" };
const config = { WHATSAPP_MODE: "live", META_GRAPH_API_VERSION: "v23.0", META_APP_SECRET: "webhook-secret", META_WEBHOOK_VERIFY_TOKEN: "verify-me", TOKEN_ENCRYPTION_KEY: "11".repeat(32), REDIS_URL: "redis://localhost:6379" } as AppConfig;

async function createApp(overrides: Partial<AppConfig> = {}) {
  const app = Fastify();
  app.decorate("config", { ...config, ...overrides });
  app.decorate("authenticate", async (request) => { request.user = { sub: "owner", workspaceId, role: "OWNER", email: "owner@example.test", name: "Owner", workspaceName: "Test", iat: 0, exp: 0 }; });
  await app.register(rawBody, { field: "rawBody", global: false, encoding: false, runFirst: true });
  await app.register(whatsappRoutes);
  return app;
}
const signedHeaders = (body: string) => ({ "content-type": "application/json", "x-hub-signature-256": `sha256=${createHmac("sha256", config.META_APP_SECRET).update(body).digest("hex")}` });
const change = (phone: string, ids: string[]) => ({ field: "messages", value: { metadata: { phone_number_id: phone }, messages: ids.map((id) => ({ id, from: "910000000001", timestamp: String(Math.floor(Date.now() / 1000)), text: { body: id } })) } });

beforeEach(() => { vi.resetAllMocks(); mocks.accountFindFirst.mockResolvedValue(null); mocks.accountFindUnique.mockResolvedValue(null); mocks.accountFindMany.mockResolvedValue([]); mocks.eventCreate.mockResolvedValue({ id: "event-1", processedAt: null }); mocks.eventFindUnique.mockResolvedValue(null); mocks.enqueue.mockResolvedValue(undefined); });
afterEach(() => vi.unstubAllGlobals());

describe("WhatsApp account verification", () => {
  it("lists approved templates only for the signed-in workspace and never exposes the token", async () => {
    const encrypted = encryptSecret(input.accessToken, config.TOKEN_ENCRYPTION_KEY);
    mocks.accountFindFirst.mockResolvedValue({ wabaId: input.wabaId, encryptedAccessToken: encrypted.ciphertext, tokenIv: encrypted.iv, tokenAuthTag: encrypted.authTag });
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ name: "welcome", language: "en", status: "APPROVED", category: "UTILITY", components: [{ type: "BODY", text: "Hello" }] }, { name: "pending", language: "en", status: "PENDING" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const app = await createApp();
    try { const response = await app.inject("/templates"); expect(response.statusCode).toBe(200); expect(response.json().templates).toEqual([{ name: "welcome", language: "en", category: "UTILITY", body: "Hello" }]); expect(response.body).not.toContain(input.accessToken); expect(mocks.accountFindFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId, verificationMode: "live", status: "CONNECTED" } })); expect(String(fetchMock.mock.calls[0][0])).toContain("graph.facebook.com/v23.0/67890/message_templates"); }
    finally { await app.close(); }
  });
  it("does not fetch templates from Meta in demo mode", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock); const app = await createApp({ WHATSAPP_MODE: "mock" });
    try { expect((await app.inject("/templates")).json()).toMatchObject({ mode: "mock", templates: [] }); expect(fetchMock).not.toHaveBeenCalled(); }
    finally { await app.close(); }
  });
  it("re-verifies stored live accounts without exposing the encrypted token", async () => {
    const encrypted = encryptSecret(input.accessToken, config.TOKEN_ENCRYPTION_KEY);
    mocks.accountFindFirst.mockResolvedValue({ phoneNumberId: input.phoneNumberId, wabaId: input.wabaId, status: "CONNECTED", verificationMode: "live", encryptedAccessToken: encrypted.ciphertext, tokenIv: encrypted.iv, tokenAuthTag: encrypted.authTag, updatedAt: new Date() });
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "12345", status: "CONNECTED" }] }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "12345", status: "RESTRICTED" }] }), { status: 200 })).mockResolvedValueOnce(new Response("{}", { status: 401 })).mockRejectedValueOnce(new Error("network"));
    vi.stubGlobal("fetch", fetchMock);
    const app = await createApp();
    try {
      const verified = await app.inject("/account"); expect(verified.json().account.status).toBe("CONNECTED");
      expect(verified.body).not.toContain(input.accessToken); expect(verified.body).not.toContain(encrypted.ciphertext); expect(verified.body).not.toContain("tokenAuthTag");
      expect((await app.inject("/account")).json().account.status).toBe("NEEDS_ATTENTION");
      expect((await app.inject("/account")).json().account.status).toBe("NEEDS_ATTENTION");
      expect((await app.inject("/account")).json().account.status).toBe("VERIFICATION_UNAVAILABLE");
      expect(mocks.accountFindFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId } }));
    } finally { await app.close(); }
  });
  it("does not make Meta requests for an old live account while mock mode is active", async () => {
    mocks.accountFindFirst.mockResolvedValue({ phoneNumberId: input.phoneNumberId, wabaId: input.wabaId, status: "CONNECTED", verificationMode: "live" });
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    const app = await createApp({ WHATSAPP_MODE: "mock" });
    try { expect((await app.inject("/account")).json().account.status).toBe("VERIFICATION_UNAVAILABLE"); expect(fetchMock).not.toHaveBeenCalled(); }
    finally { await app.close(); }
  });
  it("rejects a number owned by another workspace without contacting Meta", async () => {
    mocks.accountFindUnique.mockResolvedValue({ workspaceId: otherWorkspace });
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    const app = await createApp();
    try { const response = await app.inject({ method: "PUT", url: "/account", payload: input }); expect(response.statusCode).toBe(409); expect(fetchMock).not.toHaveBeenCalled(); expect(mocks.accountUpsert).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
  it("verifies live credentials and saves Meta display and status fields for the owning workspace", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "12345", display_phone_number: "+91 12345", verified_name: "Anra", name_status: "APPROVED", code_verification_status: "VERIFIED", status: "CONNECTED" }] }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    mocks.accountUpsert.mockImplementation(async ({ create }) => ({ ...create, updatedAt: new Date() }));
    const app = await createApp();
    try {
      const response = await app.inject({ method: "PUT", url: "/account", payload: input });
      expect(response.statusCode).toBe(200);
      expect(response.json().account).toMatchObject({ displayPhoneNumber: "+91 12345", verifiedName: "Anra", nameStatus: "APPROVED", codeVerificationStatus: "VERIFIED", verificationMode: "live" });
      expect(String(fetchMock.mock.calls[0][0])).toContain("https://graph.facebook.com/v23.0/67890/phone_numbers?");
      expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${input.accessToken}`);
      expect(String(fetchMock.mock.calls[1][0])).toBe("https://graph.facebook.com/v23.0/67890/subscribed_apps");
      expect(mocks.accountUpsert).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId_phoneNumberId: { workspaceId, phoneNumberId: input.phoneNumberId } }, update: expect.not.objectContaining({ workspaceId: expect.anything() }) }));
      expect(JSON.stringify(response.json())).not.toContain(input.accessToken);
    } finally { await app.close(); }
  });
  it("rejects invalid Meta credentials and returns a gateway error on network failure", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response("{}", { status: 401 })).mockRejectedValueOnce(new Error("network")); vi.stubGlobal("fetch", fetchMock);
    const app = await createApp();
    try { expect((await app.inject({ method: "PUT", url: "/account", payload: input })).statusCode).toBe(400); expect((await app.inject({ method: "PUT", url: "/account", payload: input })).statusCode).toBe(502); expect(mocks.accountUpsert).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
  it("does not save a live connection if Meta rejects its webhook subscription", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "12345", status: "CONNECTED" }] }), { status: 200 })).mockResolvedValueOnce(new Response("{}", { status: 403 })));
    const app = await createApp();
    try { expect((await app.inject({ method: "PUT", url: "/account", payload: input })).statusCode).toBe(400); expect(mocks.accountUpsert).not.toHaveBeenCalled(); }
    finally { await app.close(); }
  });
  it("accepts absent or null optional Meta display information", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "12345", verified_name: null }] }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 })));
    mocks.accountUpsert.mockImplementation(async ({ create }) => ({ ...create, updatedAt: new Date() }));
    const app = await createApp();
    try { const response = await app.inject({ method: "PUT", url: "/account", payload: input }); expect(response.statusCode).toBe(200); expect(response.json().account.verifiedName).toBeNull(); } finally { await app.close(); }
  });
  it("does not call Meta in mock mode and handles a concurrent ownership conflict", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock); mocks.accountUpsert.mockRejectedValue({ code: "P2002" });
    const app = await createApp({ WHATSAPP_MODE: "mock" });
    try { expect((await app.inject({ method: "PUT", url: "/account", payload: input })).statusCode).toBe(409); expect(fetchMock).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
  it("saves demo credentials without making a Graph API request", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    mocks.accountUpsert.mockImplementation(async ({ create }) => ({ ...create, updatedAt: new Date() }));
    const app = await createApp({ WHATSAPP_MODE: "mock" });
    try { const response = await app.inject({ method: "PUT", url: "/account", payload: input }); expect(response.statusCode).toBe(200); expect(response.json().account.verificationMode).toBe("mock"); expect(fetchMock).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
  it("rejects a phone number that is not in the supplied WABA", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ id: "77777" }] }), { status: 200 })));
    const app = await createApp();
    try { const response = await app.inject({ method: "PUT", url: "/account", payload: input }); expect(response.statusCode).toBe(400); expect(mocks.accountUpsert).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
});

describe("WhatsApp webhook", () => {
  it("verifies the challenge and rejects an invalid token", async () => {
    const app = await createApp();
    try { const valid = await app.inject("/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=hello"); expect(valid.statusCode).toBe(200); expect(valid.body).toBe("hello"); expect((await app.inject("/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=hello")).statusCode).toBe(403); } finally { await app.close(); }
  });
  it("rejects invalid signatures before looking up any workspace", async () => {
    const app = await createApp();
    try { const response = await app.inject({ method: "POST", url: "/webhook", payload: "{}", headers: { "content-type": "application/json", "x-hub-signature-256": "sha256=bad" } }); expect(response.statusCode).toBe(401); expect(mocks.accountFindMany).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
  it("partitions multiple entries and changes by workspace and skips unknown numbers", async () => {
    mocks.accountFindMany.mockResolvedValue([{ phoneNumberId: "11", workspaceId }, { phoneNumberId: "22", workspaceId: otherWorkspace }, { phoneNumberId: "33", workspaceId }]);
    mocks.eventCreate.mockResolvedValueOnce({ id: "event-a", processedAt: null }).mockResolvedValueOnce({ id: "event-b", processedAt: null });
    const body = JSON.stringify({ entry: [{ id: "waba-a", changes: [change("11", ["a1", "a2"]), change("22", ["b1"])] }, { id: "waba-b", changes: [change("33", ["a3"]), change("44", ["ignored"])] }] });
    const app = await createApp();
    try {
      const response = await app.inject({ method: "POST", url: "/webhook", payload: body, headers: signedHeaders(body) });
      expect(response.statusCode).toBe(200); expect(mocks.eventCreate).toHaveBeenCalledTimes(2);
      const first = mocks.eventCreate.mock.calls[0][0].data; const second = mocks.eventCreate.mock.calls[1][0].data;
      expect(first.workspaceId).toBe(workspaceId); expect(second.workspaceId).toBe(otherWorkspace);
      expect(JSON.stringify(first.payload)).toContain("a1"); expect(JSON.stringify(first.payload)).toContain("a2"); expect(JSON.stringify(first.payload)).toContain("a3"); expect(JSON.stringify(first.payload)).not.toContain("b1");
      expect(JSON.stringify(second.payload)).toContain("b1"); expect(JSON.stringify(second.payload)).not.toContain("a1");
      expect(first.eventKey).not.toBe(second.eventKey); expect(mocks.enqueue).toHaveBeenCalledTimes(2);
    } finally { await app.close(); }
  });
  it("reuses an unprocessed event after a duplicate delivery or enqueue failure", async () => {
    mocks.accountFindMany.mockResolvedValue([{ phoneNumberId: "11", workspaceId }]); mocks.eventCreate.mockRejectedValue({ code: "P2002" }); mocks.eventFindUnique.mockResolvedValue({ id: "existing", processedAt: null });
    const body = JSON.stringify({ entry: [{ changes: [change("11", ["a1"])] }] }); const app = await createApp();
    try { expect((await app.inject({ method: "POST", url: "/webhook", payload: body, headers: signedHeaders(body) })).statusCode).toBe(200); expect(mocks.enqueue).toHaveBeenCalledWith("existing", config.REDIS_URL); mocks.eventFindUnique.mockResolvedValue({ id: "existing", processedAt: new Date() }); await app.inject({ method: "POST", url: "/webhook", payload: body, headers: signedHeaders(body) }); expect(mocks.enqueue).toHaveBeenCalledTimes(1); } finally { await app.close(); }
  });
  it("rejects stale or malformed signed payloads", async () => {
    const stale = change("11", ["a1"]); stale.value.messages[0].timestamp = "1";
    const app = await createApp();
    try {
      for (const body of [JSON.stringify({ entry: [{ changes: [stale] }] }), JSON.stringify({ entry: "invalid" })]) {
        expect((await app.inject({ method: "POST", url: "/webhook", payload: body, headers: signedHeaders(body) })).statusCode).toBe(400);
      }
      expect(mocks.eventCreate).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });
  it("accepts signed account-update events without disrupting message delivery", async () => {
    const body = JSON.stringify({ entry: [{ id: "67890", time: Math.floor(Date.now() / 1000), changes: [{ field: "account_update", value: { event: "PARTNER_ADDED" } }] }] });
    const app = await createApp();
    try { expect((await app.inject({ method: "POST", url: "/webhook", payload: body, headers: signedHeaders(body) })).statusCode).toBe(200); expect(mocks.eventCreate).not.toHaveBeenCalled(); }
    finally { await app.close(); }
  });
  it("honors a legacy deduplication key while still routing a batch to another workspace", async () => {
    mocks.accountFindMany.mockResolvedValue([{ phoneNumberId: "11", workspaceId }, { phoneNumberId: "22", workspaceId: otherWorkspace }]);
    mocks.eventFindUnique.mockResolvedValue({ id: "legacy", workspaceId, processedAt: new Date() });
    const body = JSON.stringify({ entry: [{ changes: [change("11", ["a1"]), change("22", ["b1"])] }] }); const app = await createApp();
    try { expect((await app.inject({ method: "POST", url: "/webhook", payload: body, headers: signedHeaders(body) })).statusCode).toBe(200); expect(mocks.eventCreate).toHaveBeenCalledTimes(1); expect(mocks.eventCreate.mock.calls[0][0].data.workspaceId).toBe(otherWorkspace); } finally { await app.close(); }
  });
});
