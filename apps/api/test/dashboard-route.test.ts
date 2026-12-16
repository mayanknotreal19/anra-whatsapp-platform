import Fastify from "fastify";
import { expect, it, vi } from "vitest";
import { marketingRoutes } from "../src/marketing/routes.js";

const db = vi.hoisted(() => ({
  campaignMessage: { count: vi.fn() },
  aiReplyLog: { count: vi.fn(), findMany: vi.fn() },
  conversation: { count: vi.fn() },
  lead: { count: vi.fn() },
  adLead: { count: vi.fn(), findMany: vi.fn() },
  wallet: { findUnique: vi.fn() },
  campaign: { findMany: vi.fn() },
  $queryRaw: vi.fn(),
}));
vi.mock("../src/prisma.js", () => ({ prisma: db }));

it("returns workspace totals, scoped daily activity and the five newest events in order", async () => {
  const workspaceId = "00000000-0000-0000-0000-000000000001";
  const app = Fastify();
  app.decorate("authenticate", async (request) => {
    request.user = {
      sub: "user",
      workspaceId,
      role: "OWNER",
      email: "demo@example.test",
      name: "Owner",
      workspaceName: "Demo",
      iat: 0,
      exp: 0,
    };
  });
  await app.register(marketingRoutes);
  const daily = [{ day: "2026-12-15", messages: 6, delivered: 3, read: 1, failed: 1 }];
  db.$queryRaw.mockResolvedValue(daily);
  db.campaignMessage.count
    .mockResolvedValueOnce(5)
    .mockResolvedValueOnce(3)
    .mockResolvedValueOnce(1)
    .mockResolvedValueOnce(1);
  db.aiReplyLog.count.mockResolvedValue(4);
  db.conversation.count.mockResolvedValue(2);
  db.lead.count.mockResolvedValue(3);
  db.adLead.count.mockResolvedValue(1);
  db.wallet.findUnique.mockResolvedValue({ balanceMinorUnits: 12500 });
  db.campaign.findMany.mockResolvedValue([{ id: "launch", createdAt: new Date(4000), name: "Launch" }]);
  db.adLead.findMany.mockResolvedValue([{ id: "ad", createdAt: new Date(6000), headline: "Offer" }]);
  db.aiReplyLog.findMany.mockResolvedValue(
    [5, 3, 2, 1].map((n) => ({ id: String(n), createdAt: new Date(n * 1000) })),
  );
  try {
    const response = await app.inject("/dashboard/summary?workspaceId=another");
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      sent: 5,
      delivered: 3,
      read: 1,
      failed: 1,
      aiReplies: 4,
      handoffs: 2,
      leads: 4,
      walletBalanceMinorUnits: 12500,
      daily,
    });
    expect(response.json().activity.map((event: { id: string }) => event.id)).toEqual([
      "ad",
      "5",
      "launch",
      "3",
      "2",
    ]);
    expect(db.$queryRaw).toHaveBeenCalledWith(expect.any(Array), workspaceId);
    for (const model of [db.campaign, db.aiReplyLog, db.adLead]) {
      expect(model.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { workspaceId }, take: 5 }),
      );
    }
  } finally {
    await app.close();
  }
});
