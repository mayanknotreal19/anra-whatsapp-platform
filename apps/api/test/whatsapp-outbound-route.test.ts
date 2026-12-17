import Fastify from "fastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";
const mocks = vi.hoisted(() => ({ conversation: vi.fn(), existing: vi.fn(), inbound: vi.fn(), account: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), statuses: vi.fn(), send: vi.fn() }));
vi.mock("../src/prisma.js", () => ({ prisma: { conversation: { findFirst: mocks.conversation }, message: { findUnique: mocks.existing, findFirst: mocks.inbound, create: mocks.create, update: mocks.update, updateMany: mocks.updateMany }, whatsAppAccount: { findFirst: mocks.account }, whatsAppDeliveryStatus: { findMany: mocks.statuses } } }));
vi.mock("../src/whatsapp/send-message.js", () => ({ SendError: class extends Error { uncertain = false; }, sendTextToMeta: mocks.send }));
import { conversationRoutes } from "../src/whatsapp/conversations.js";
const workspaceId = "00000000-0000-4000-8000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const requestId = "00000000-0000-4000-8000-000000000003";
async function appFor(mode: "mock" | "live", enabled = false) {
  const app = Fastify();
  app.decorate("config", { WHATSAPP_MODE: mode, WHATSAPP_LIVE_SEND_ENABLED: enabled } as AppConfig);
  app.decorate("authenticate", async (request) => { request.user = { sub: "user", workspaceId, role: "OWNER", email: "test@example.test", name: "Test", workspaceName: "Test", iat: 0, exp: 0 }; });
  await app.register(conversationRoutes);
  return app;
}
const post = (app: Awaited<ReturnType<typeof appFor>>) => app.inject({ method: "POST", url: `/conversations/${id}/messages`, payload: { body: "Hello", requestId } });
beforeEach(() => { vi.resetAllMocks(); mocks.conversation.mockResolvedValue({ id, contact: { phone: "+919000000001", optInStatus: "OPTED_IN" } }); mocks.existing.mockResolvedValue(null); mocks.inbound.mockResolvedValue({ whatsappPhoneNumberId: "123" }); mocks.account.mockResolvedValue({ phoneNumberId: "123" }); mocks.create.mockResolvedValue({ id: "message" }); mocks.statuses.mockResolvedValue([]); mocks.send.mockResolvedValue("wamid.test"); });
describe("outbound replies", () => {
  it("rejects a different workspace's conversation", async () => { const app = await appFor("live", true); mocks.conversation.mockResolvedValue(null); expect((await post(app)).statusCode).toBe(404); expect(mocks.conversation).toHaveBeenCalledWith(expect.objectContaining({ where: { id, workspaceId } })); expect(mocks.send).not.toHaveBeenCalled(); await app.close(); });
  it("requires an explicit live switch and a recent inbound with consent", async () => { const app = await appFor("live"); expect((await post(app)).statusCode).toBe(403); expect(mocks.send).not.toHaveBeenCalled(); await app.close(); const enabled = await appFor("live", true); mocks.inbound.mockResolvedValue(null); expect((await post(enabled)).statusCode).toBe(409); expect(mocks.send).not.toHaveBeenCalled(); await enabled.close(); });
  it("does not send when consent was not recorded", async () => { const app = await appFor("live", true); mocks.conversation.mockResolvedValue({ id, contact: { phone: "+919000000001", optInStatus: "UNKNOWN" } }); expect((await post(app)).statusCode).toBe(409); expect(mocks.send).not.toHaveBeenCalled(); await app.close(); });
  it("never contacts Meta in demo mode", async () => { const app = await appFor("mock"); expect((await post(app)).json().message.deliveryStatus).toBe("DEMO"); expect(mocks.send).not.toHaveBeenCalled(); await app.close(); });
  it("sends using the account that received the message and prevents duplicates", async () => { const app = await appFor("live", true); expect((await post(app)).statusCode).toBe(201); expect(mocks.account).toHaveBeenCalledWith({ where: { workspaceId, phoneNumberId: "123", verificationMode: "live", status: "CONNECTED" } }); expect(mocks.send).toHaveBeenCalledTimes(1); mocks.existing.mockResolvedValue({ id: "message" }); expect((await post(app)).statusCode).toBe(409); expect(mocks.send).toHaveBeenCalledTimes(1); await app.close(); });
});
