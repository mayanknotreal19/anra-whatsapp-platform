import Fastify from "fastify";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ contactFind: vi.fn(), contactUpdate: vi.fn(), contactDelete: vi.fn(), contacts: vi.fn(), flowUpdate: vi.fn(), flowFind: vi.fn(), flowDelete: vi.fn(), leads: vi.fn(), leadDelete: vi.fn() }));
vi.mock("../src/prisma.js", () => {
  const prisma = { contact: { findFirst: db.contactFind, update: db.contactUpdate, deleteMany: db.contactDelete, findMany: db.contacts }, chatbotFlow: { updateMany: db.flowUpdate, findFirst: db.flowFind, deleteMany: db.flowDelete }, lead: { findMany: db.leads, deleteMany: db.leadDelete }, $transaction: async (fn: (tx: unknown) => unknown) => fn(prisma) };
  return { prisma };
});
vi.mock("../src/marketing/campaign-queue.js", () => ({ enqueueCampaignMessage: vi.fn() }));
import { marketingRoutes } from "../src/marketing/routes.js";

const workspaceId = "00000000-0000-0000-0000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const input = { name: "Asha", phone: "+919876543210", tags: ["customer"], optInStatus: "OPTED_IN", optInSource: "Website" };
async function createApp(role = "OWNER") {
  const app = Fastify();
  app.decorate("authenticate", async (request) => { request.user = { sub: "user", workspaceId, role, email: "test@example.test", name: "Test", workspaceName: "Test", iat: 0, exp: 0 }; });
  await app.register(marketingRoutes);
  return app;
}
beforeEach(() => vi.resetAllMocks());

describe("workspace mutations", () => {
  it("blocks non-owners from changing the alert number", async () => {
    for (const role of ["ADMIN", "AGENT"]) {
      const app = await createApp(role);
      try { expect((await app.inject({ method: "PUT", url: "/handoff-settings", payload: { alertWhatsappNumber: "+919876543210" } })).statusCode).toBe(403); }
      finally { await app.close(); }
    }
  });
  it("edits owned contacts and records opt-in when consent changes", async () => {
    db.contactFind.mockResolvedValue({ id, workspaceId, optInStatus: "UNKNOWN", optInAt: null });
    db.contactUpdate.mockResolvedValue({ id, ...input });
    const app = await createApp();
    try {
      const response = await app.inject({ method: "PUT", url: `/contacts/${id}`, payload: input });
      expect(response.statusCode).toBe(200);
      expect(db.contactFind).toHaveBeenCalledWith({ where: { id, workspaceId } });
      expect(db.contactUpdate).toHaveBeenCalledWith({ where: { id, workspaceId }, data: { ...input, optInAt: expect.any(Date) } });
      db.contactFind.mockResolvedValue(null);
      expect((await app.inject({ method: "PUT", url: `/contacts/${id}`, payload: input })).statusCode).toBe(404);
      expect(db.contactUpdate).toHaveBeenCalledTimes(1);
    } finally { await app.close(); }
  });
  it("deletes only owned contacts and their leads", async () => {
    db.contactDelete.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 }); db.leadDelete.mockResolvedValue({ count: 1 });
    const app = await createApp();
    try {
      expect((await app.inject({ method: "DELETE", url: `/contacts/${id}` })).statusCode).toBe(204);
      expect(db.contactDelete).toHaveBeenCalledWith({ where: { id, workspaceId } });
      expect(db.leadDelete).toHaveBeenCalledWith({ where: { workspaceId, contactId: id } });
      expect((await app.inject({ method: "DELETE", url: `/contacts/${id}` })).statusCode).toBe(404);
      expect(db.leadDelete).toHaveBeenCalledTimes(1);
    } finally { await app.close(); }
  });
  it("restricts flow changes by workspace and role", async () => {
    db.flowUpdate.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 }); db.flowFind.mockResolvedValue({ id, active: false }); db.flowDelete.mockResolvedValue({ count: 0 });
    const app = await createApp();
    const agent = await createApp("AGENT");
    try {
      expect((await app.inject({ method: "PUT", url: `/flows/${id}`, payload: { active: false } })).statusCode).toBe(200);
      expect(db.flowUpdate).toHaveBeenCalledWith({ where: { id, workspaceId }, data: { active: false } });
      expect((await app.inject({ method: "PUT", url: `/flows/${id}`, payload: { replyMessage: "hello" } })).statusCode).toBe(404);
      expect((await app.inject({ method: "DELETE", url: `/flows/${id}` })).statusCode).toBe(404);
      expect(db.flowDelete).toHaveBeenCalledWith({ where: { id, workspaceId } });
      expect((await agent.inject({ method: "DELETE", url: `/flows/${id}` })).statusCode).toBe(403);
    } finally { await app.close(); await agent.close(); }
  });
  it("joins AI leads only to contacts in the authenticated workspace", async () => {
    db.leads.mockResolvedValue([{ id: "lead", workspaceId, contactId: id, need: "Pricing" }]); db.contacts.mockResolvedValue([{ id, name: "Asha", phone: "+919876543210" }]);
    const app = await createApp();
    try {
      const response = await app.inject("/leads?workspaceId=other");
      expect(response.statusCode).toBe(200);
      expect(db.leads).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId } }));
      expect(db.contacts).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId, id: { in: [id] } } }));
      expect(response.json().leads[0]).toMatchObject({ need: "Pricing", contact: { name: "Asha" } });
    } finally { await app.close(); }
  });
});
