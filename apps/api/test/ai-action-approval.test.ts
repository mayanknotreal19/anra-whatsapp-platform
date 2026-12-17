import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { AppConfig } from "../src/config.js";
import { AiAgentService } from "../src/ai/service.js";

describe("AI action approval", () => {
  it("does not execute an action from another workspace", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const contactUpdate = vi.fn();
    const db = { pendingAiAction: { updateMany }, contact: { update: contactUpdate } } as unknown as PrismaClient;
    expect(await new AiAgentService(db, {} as AppConfig).confirmAction("workspace-a", "action-b")).toBe(false);
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "action-b", workspaceId: "workspace-a", status: "PENDING" } }));
    expect(contactUpdate).not.toHaveBeenCalled();
  });
  it("executes a validated action only after an approval claim", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirstOrThrow = vi.fn().mockResolvedValue({ contactId: "contact", conversationId: "conversation", payload: { name: "tag_contact", arguments: { tag: "customer" } } });
    const contactUpdate = vi.fn();
    const db = { pendingAiAction: { updateMany, findFirstOrThrow }, contact: { update: contactUpdate } } as unknown as PrismaClient;
    expect(await new AiAgentService(db, {} as AppConfig).confirmAction("workspace-a", "action-a")).toBe(true);
    expect(contactUpdate).toHaveBeenCalledWith({ where: { id: "contact", workspaceId: "workspace-a" }, data: { tags: { push: "customer" } } });
  });
});
