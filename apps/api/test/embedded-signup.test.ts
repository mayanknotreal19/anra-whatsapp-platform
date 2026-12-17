import Fastify from "fastify";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";

const mocks = vi.hoisted(() => ({ accounts: new Map<string, string>(), findFirst: vi.fn(), findUnique: vi.fn(), upsert: vi.fn(), counter: 0 }));
vi.mock("../src/prisma.js", () => ({ prisma: { whatsAppAccount: { findFirst: mocks.findFirst, findUnique: mocks.findUnique, upsert: mocks.upsert } } }));
vi.mock("../src/whatsapp/queue.js", () => ({ enqueueWebhookEvent: vi.fn() }));
vi.mock("../src/whatsapp/signup-state.js", () => ({
  closeSignupStateStore: vi.fn(),
  issueSignupState: vi.fn(async (_url: string, owner: unknown) => { const state = `s${String(++mocks.counter).padStart(42, "0")}`; mocks.accounts.set(state, JSON.stringify(owner)); return state; }),
  consumeSignupState: vi.fn(async (_url: string, state: string, owner: unknown) => { if (mocks.accounts.get(state) !== JSON.stringify(owner)) return false; mocks.accounts.delete(state); return true; }),
}));
import { whatsappRoutes } from "../src/whatsapp/routes.js";

const workspaceA = "00000000-0000-4000-8000-000000000001";
const workspaceB = "00000000-0000-4000-8000-000000000002";
const base = { WHATSAPP_MODE: "mock", REDIS_URL: "redis://localhost:1", TOKEN_ENCRYPTION_KEY: "11".repeat(32), META_GRAPH_API_VERSION: "v23.0", META_EMBEDDED_SIGNUP_GRAPH_VERSION: "v27.0", META_APP_ID: "12345", META_LOGIN_CONFIG_ID: "67890", META_APP_SECRET: "test-app-secret", META_WEBHOOK_VERIFY_TOKEN: "test-verify-token" } as AppConfig;
async function appFor(workspaceId = workspaceA, role = "OWNER", config: Partial<AppConfig> = {}) {
  const app = Fastify();
  app.decorate("config", { ...base, ...config });
  app.decorate("authenticate", async (request) => { request.user = { sub: "test-owner", workspaceId, role, email: "owner@example.test", name: "Owner", workspaceName: "Shop", iat: 0, exp: 0 }; });
  await app.register(whatsappRoutes);
  return app;
}
beforeEach(() => { mocks.accounts.clear(); mocks.counter = 0; mocks.findFirst.mockReset().mockResolvedValue(null); mocks.findUnique.mockReset().mockResolvedValue(null); mocks.upsert.mockReset().mockImplementation(async ({ create }) => ({ ...create, updatedAt: new Date() })); });
afterEach(() => vi.unstubAllGlobals());

describe("guided WhatsApp signup", () => {
  it("completes an explicitly labelled mock flow without calling Meta or returning encrypted credentials", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    const app = await appFor();
    try {
      const config = await app.inject("/embedded-signup/config"); expect(config.json()).toEqual({ mode: "mock" });
      const start = await app.inject({ method: "POST", url: "/embedded-signup/start" }); expect(start.statusCode).toBe(200);
      const state = start.json().state as string;
      const completed = await app.inject({ method: "POST", url: "/embedded-signup/complete", payload: { mode: "mock", state } });
      expect(completed.statusCode).toBe(200);
      expect(completed.json().account).toMatchObject({ verificationMode: "mock", status: "DEMO" });
      expect(completed.json().message).toContain("No Meta account was connected");
      expect(completed.body).not.toContain("encryptedAccessToken");
      expect(completed.body).not.toContain("tokenAuthTag");
      expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ workspaceId_phoneNumberId: expect.objectContaining({ workspaceId: workspaceA }) }) }));
      expect(fetchMock).not.toHaveBeenCalled();
      expect((await app.inject({ method: "POST", url: "/embedded-signup/complete", payload: { mode: "mock", state } })).statusCode).toBe(400);
    } finally { await app.close(); }
  });
  it("binds the session to its workspace and owner, without consuming it for another workspace", async () => {
    const owner = await appFor(); const other = await appFor(workspaceB); const agent = await appFor(workspaceA, "AGENT");
    try {
      expect((await agent.inject({ method: "POST", url: "/embedded-signup/start" })).statusCode).toBe(403);
      const state = (await owner.inject({ method: "POST", url: "/embedded-signup/start" })).json().state as string;
      expect((await other.inject({ method: "POST", url: "/embedded-signup/complete", payload: { mode: "mock", state } })).statusCode).toBe(400);
      expect(mocks.upsert).not.toHaveBeenCalled();
      expect((await owner.inject({ method: "POST", url: "/embedded-signup/complete", payload: { mode: "mock", state } })).statusCode).toBe(200);
    } finally { await owner.close(); await other.close(); await agent.close(); }
  });
  it("rejects unknown fields, canceled sessions, and mock mode when live WhatsApp is enabled", async () => {
    const app = await appFor(); const live = await appFor(workspaceA, "OWNER", { WHATSAPP_MODE: "live", META_EMBEDDED_SIGNUP_MODE: "mock" });
    try {
      expect((await live.inject("/embedded-signup/config")).json().mode).toBe("disabled");
      const state = (await app.inject({ method: "POST", url: "/embedded-signup/start" })).json().state as string;
      expect((await app.inject({ method: "POST", url: "/embedded-signup/complete", payload: { mode: "mock", state, workspaceId: workspaceB } })).statusCode).toBe(400);
      expect((await app.inject({ method: "POST", url: "/embedded-signup/cancel", payload: { mode: "mock", state } })).statusCode).toBe(204);
      expect((await app.inject({ method: "POST", url: "/embedded-signup/complete", payload: { mode: "mock", state } })).statusCode).toBe(400);
    } finally { await app.close(); await live.close(); }
  });
  it("exchanges a code, verifies account ownership, subscribes webhooks and registers the number server-side", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "server-only-token" }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "12345", verified_name: "Shop" }] }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const app = await appFor(workspaceA, "OWNER", { WHATSAPP_MODE: "live", META_EMBEDDED_SIGNUP_MODE: "live" });
    try {
      const state = (await app.inject({ method: "POST", url: "/embedded-signup/start" })).json().state as string;
      const response = await app.inject({ method: "POST", url: "/embedded-signup/complete", payload: { mode: "live", state, code: "temporary-code", wabaId: "67890", phoneNumberId: "12345", pin: "987654", event: "FINISH" } });
      expect(response.statusCode).toBe(200);
      expect(response.json().account).toMatchObject({ verificationMode: "live", phoneNumberId: "12345", verifiedName: "Shop" });
      for (const hidden of ["server-only-token", "temporary-code", "987654", "encryptedAccessToken"]) expect(response.body).not.toContain(hidden);
      expect(fetchMock).toHaveBeenCalledTimes(4);
      expect(fetchMock.mock.calls.map((call) => new URL(call[0]).hostname)).toEqual(Array(4).fill("graph.facebook.com"));
      expect(new URL(fetchMock.mock.calls[2][0]).pathname).toBe("/v27.0/67890/subscribed_apps");
      expect(new URL(fetchMock.mock.calls[3][0]).pathname).toBe("/v27.0/12345/register");
    } finally { await app.close(); }
  });
  it("does not save a connection when Meta rejects authorization or the number belongs elsewhere", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 401 })); vi.stubGlobal("fetch", fetchMock);
    const app = await appFor(workspaceA, "OWNER", { WHATSAPP_MODE: "live", META_EMBEDDED_SIGNUP_MODE: "live" });
    try {
      const payload = { mode: "live", code: "temporary-code", wabaId: "67890", phoneNumberId: "12345", pin: "987654", event: "FINISH" };
      let state = (await app.inject({ method: "POST", url: "/embedded-signup/start" })).json().state as string;
      expect((await app.inject({ method: "POST", url: "/embedded-signup/complete", payload: { ...payload, state } })).statusCode).toBe(400);
      expect(mocks.upsert).not.toHaveBeenCalled();
      mocks.findUnique.mockResolvedValue({ workspaceId: workspaceB });
      state = (await app.inject({ method: "POST", url: "/embedded-signup/start" })).json().state as string;
      expect((await app.inject({ method: "POST", url: "/embedded-signup/complete", payload: { ...payload, state } })).statusCode).toBe(409);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(mocks.upsert).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });
  it("does not report a connection when webhook subscription fails", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "server-only-token" }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ id: "12345" }] }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ success: false }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const app = await appFor(workspaceA, "OWNER", { WHATSAPP_MODE: "live", META_EMBEDDED_SIGNUP_MODE: "live" });
    try {
      const state = (await app.inject({ method: "POST", url: "/embedded-signup/start" })).json().state as string;
      const response = await app.inject({ method: "POST", url: "/embedded-signup/complete", payload: { mode: "live", state, code: "temporary-code", wabaId: "67890", phoneNumberId: "12345", pin: "987654", event: "FINISH" } });
      expect(response.statusCode).toBe(502); expect(mocks.upsert).not.toHaveBeenCalled(); expect(fetchMock).toHaveBeenCalledTimes(3);
    } finally { await app.close(); }
  });
});
