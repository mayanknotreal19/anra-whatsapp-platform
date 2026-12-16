import Fastify from "fastify";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ conversations: vi.fn(), conversation: vi.fn(), messages: vi.fn(), updateMany: vi.fn() }));
vi.mock("../src/prisma.js", () => ({ prisma: { conversation: { findMany: mocks.conversations, findFirst: mocks.conversation, updateMany: mocks.updateMany }, message: { findMany: mocks.messages } } }));
import { conversationRoutes } from "../src/whatsapp/conversations.js";

const workspaceId = "00000000-0000-0000-0000-000000000001";
const conversationId = "00000000-0000-0000-0000-000000000002";
async function createApp() {
  const app = Fastify();
  app.decorate("authenticate", async (request) => { request.user = { sub: "user", workspaceId, role: "OWNER", email: "owner@example.test", name: "Owner", workspaceName: "Test", iat: 0, exp: 0 }; });
  await app.register(conversationRoutes);
  return app;
}
beforeEach(() => vi.clearAllMocks());

describe("inbox workspace isolation", () => {
  it("resolves only an open handoff in the authenticated workspace", async () => {
    mocks.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    mocks.conversation.mockResolvedValue(null);
    const app = await createApp();
    try {
      const response = await app.inject({ method: "POST", url: `/conversations/${conversationId}/resolve` });
      expect(response.statusCode).toBe(200);
      expect(mocks.updateMany).toHaveBeenCalledWith({ where: { id: conversationId, workspaceId, status: "NEEDS_HUMAN" }, data: { status: "OPEN" } });
      expect((await app.inject({ method: "POST", url: `/conversations/${conversationId}/resolve` })).statusCode).toBe(404);
    } finally { await app.close(); }
  });
  it("lists only the authenticated workspace's conversations with WhatsApp inbound messages", async () => {
    mocks.conversations.mockResolvedValue([{ id: conversationId, contact: { name: null, phone: "+919999999999" }, messages: [{ body: "Hello" }] }]);
    const app = await createApp();
    try { const response = await app.inject("/conversations?workspaceId=other"); expect(response.statusCode).toBe(200); expect(response.json().conversations).toHaveLength(1); expect(mocks.conversations).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId, messages: { some: { workspaceId, direction: "INBOUND", providerMessageId: { not: null } } } }, take: 50 })); } finally { await app.close(); }
  });
  it("returns 404 for a different workspace's conversation and does not query its messages", async () => {
    mocks.conversation.mockResolvedValue(null); const app = await createApp();
    try { const response = await app.inject(`/conversations/${conversationId}/messages`); expect(response.statusCode).toBe(404); expect(mocks.conversation).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: conversationId, workspaceId }) })); expect(mocks.messages).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
  it("returns only workspace-scoped messages and hides provider IDs", async () => {
    mocks.conversation.mockResolvedValue({ id: conversationId, status: "OPEN", contact: { name: null, phone: "+919999999999" } });
    mocks.messages.mockResolvedValue([{ id: "m", body: "Hello", direction: "INBOUND", createdAt: new Date(), providerMessageId: "private-provider-id" }]);
    const app = await createApp();
    try { const response = await app.inject(`/conversations/${conversationId}/messages`); expect(response.statusCode).toBe(200); expect(mocks.messages).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId, conversationId } })); expect(response.json().messages[0]).toMatchObject({ body: "Hello", source: "whatsapp" }); expect(response.body).not.toContain("private-provider-id"); } finally { await app.close(); }
  });
});
