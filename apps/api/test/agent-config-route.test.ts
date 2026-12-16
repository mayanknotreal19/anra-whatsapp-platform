import Fastify from "fastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";

const agentUpsert = vi.fn();
const knowledgeFindUnique = vi.fn();
const knowledgeUpsert = vi.fn();
const knowledgeDeleteMany = vi.fn();
const knowledgeCreateMany = vi.fn();
vi.mock("../src/prisma.js", () => ({ prisma: { agentConfig: { upsert: agentUpsert }, knowledgeDocument: { findUnique: knowledgeFindUnique, upsert: knowledgeUpsert }, knowledgeChunk: { deleteMany: knowledgeDeleteMany, createMany: knowledgeCreateMany } } }));

describe("PUT /agent", () => {
  beforeEach(() => { agentUpsert.mockReset(); knowledgeFindUnique.mockReset(); knowledgeUpsert.mockReset(); knowledgeDeleteMany.mockReset(); knowledgeCreateMany.mockReset(); });
  it("saves a workspace-scoped AI agent configuration for an owner", async () => {
    agentUpsert.mockResolvedValue({ active: true, systemInstructions: "You are a concise, helpful business assistant.", workspaceId: "00000000-0000-0000-0000-000000000001" });
    const { aiRoutes } = await import("../src/ai/routes.js");
    const app = Fastify();
    app.decorate("config", {} as AppConfig);
    app.decorate("authenticate", async (request) => { request.user = { sub: "user-id", workspaceId: "00000000-0000-0000-0000-000000000001", role: "OWNER", email: "owner@example.test", name: "Owner", workspaceName: "Test", iat: 0, exp: 0 }; });
    await app.register(aiRoutes);
    const response = await app.inject({ method: "PUT", url: "/agent", payload: { active: true, systemInstructions: "You are a concise, helpful business assistant." } });
    expect(response.statusCode).toBe(200);
    expect(agentUpsert).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId: "00000000-0000-0000-0000-000000000001" } }));
    await app.close();
  });

  it("saves workspace knowledge and reads it back", async () => {
    const workspaceId = "00000000-0000-0000-0000-000000000002";
    const content = "Services: WhatsApp broadcast setup. Pricing: ₹5,000 monthly.";
    knowledgeUpsert.mockResolvedValue({ id: "00000000-0000-0000-0000-000000000003", workspaceId, content, updatedAt: new Date() });
    knowledgeFindUnique.mockResolvedValue({ content, updatedAt: new Date(), _count: { chunks: 1 } });
    const { aiRoutes } = await import("../src/ai/routes.js");
    const app = Fastify();
    app.decorate("config", {} as AppConfig);
    app.decorate("authenticate", async (request) => { request.user = { sub: "user-id", workspaceId, role: "OWNER", email: "owner@example.test", name: "Owner", workspaceName: "Test", iat: 0, exp: 0 }; });
    await app.register(aiRoutes);
    const saved = await app.inject({ method: "PUT", url: "/knowledge", payload: { content } });
    const loaded = await app.inject({ method: "GET", url: "/knowledge" });
    expect(saved.statusCode).toBe(200);
    expect(loaded.json()).toEqual({ document: { content, updatedAt: expect.any(String), chunkCount: 1 } });
    expect(knowledgeUpsert).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId } }));
    await app.close();
  });
});
