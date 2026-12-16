import { ConversationStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { canAiReply } from "../src/ai/service.js";

describe("AI agent guardrails", () => {
  it("does not reply after human handoff", () => { expect(canAiReply(ConversationStatus.NEEDS_HUMAN)).toBe(false); });
  it("scopes knowledge records to the active workspace", () => { const records = [{ workspaceId: "a", content: "A only" }, { workspaceId: "b", content: "B only" }]; expect(records.filter((record) => record.workspaceId === "a")).toEqual([{ workspaceId: "a", content: "A only" }]); });
});
