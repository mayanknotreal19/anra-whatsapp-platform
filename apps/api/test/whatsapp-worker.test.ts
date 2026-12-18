import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";

const mocks = vi.hoisted(() => ({ eventFind: vi.fn(), eventUpdate: vi.fn(), accountFind: vi.fn(), contactUpsert: vi.fn(), conversationUpsert: vi.fn(), messageCreate: vi.fn(), messageUpdateMany: vi.fn(), statusUpsert: vi.fn(), flowFind: vi.fn(), leadUpsert: vi.fn(), reply: vi.fn() }));
vi.mock("../src/prisma.js", () => ({ prisma: { webhookEvent: { findUnique: mocks.eventFind, update: mocks.eventUpdate }, whatsAppAccount: { findMany: mocks.accountFind }, whatsAppDeliveryStatus: { upsert: mocks.statusUpsert }, contact: { upsert: mocks.contactUpsert }, conversation: { upsert: mocks.conversationUpsert }, message: { create: mocks.messageCreate, updateMany: mocks.messageUpdateMany }, chatbotFlow: { findFirst: mocks.flowFind }, adLead: { upsert: mocks.leadUpsert } } }));
vi.mock("../src/ai/service.js", () => ({ AiAgentService: class { reply = mocks.reply; } }));
import { processWebhookEvent } from "../src/whatsapp/queue.js";

const workspaceId = "workspace-a";
const message = (id: string, body: string) => ({ id, from: "910000000001", type: "text", text: { body } });
const change = (phone: string, messages: unknown[]) => ({ value: { metadata: { phone_number_id: phone }, messages } });
const config = {} as AppConfig;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.accountFind.mockResolvedValue([{ phoneNumberId: "11" }, { phoneNumberId: "33" }]);
  mocks.contactUpsert.mockResolvedValue({ id: "contact" });
  mocks.conversationUpsert.mockResolvedValue({ id: "conversation" });
  mocks.messageCreate.mockResolvedValue({ id: "message" });
  mocks.flowFind.mockResolvedValue(null);
  mocks.reply.mockResolvedValue({ replied: false, reason: "AI agent is disabled" });
});

describe("webhook worker", () => {
  it("records every incoming message only for numbers owned by the event workspace, even when AI is disabled", async () => {
    mocks.eventFind.mockResolvedValue({ id: "event", workspaceId, processedAt: null, payload: { entry: [{ changes: [change("11", [message("m1", "Hello"), message("m2", "Pricing")]), change("22", [message("foreign", "Private")])] }, { changes: [change("33", [message("m3", "Another")])] }] } });
    await processWebhookEvent("event", config);
    expect(mocks.accountFind).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ workspaceId }) }));
    expect(mocks.messageCreate).toHaveBeenCalledTimes(3);
    expect(mocks.messageCreate.mock.calls.map(([arg]) => arg.data.providerMessageId)).toEqual(["m1", "m2", "m3"]);
    expect(mocks.messageCreate.mock.calls.every(([arg]) => arg.data.workspaceId === workspaceId && arg.data.direction === "INBOUND")).toBe(true);
    expect(mocks.reply).toHaveBeenCalledTimes(3);
    expect(mocks.reply).toHaveBeenCalledWith(workspaceId, "+910000000001", "Hello", { inboundRecorded: true });
    expect(mocks.eventUpdate).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "event" } }));
  });
  it("does not duplicate a previously saved provider message and records non-text arrivals", async () => {
    mocks.eventFind.mockResolvedValue({ id: "event", workspaceId, processedAt: null, payload: { entry: [{ changes: [change("11", [message("duplicate", "Hi"), { id: "photo", from: "910000000001", type: "image" }])] }] } });
    mocks.messageCreate.mockRejectedValueOnce({ code: "P2002" }).mockResolvedValueOnce({ id: "saved" });
    await processWebhookEvent("event", config);
    expect(mocks.messageCreate.mock.calls[1][0].data).toMatchObject({ body: "[image message]", providerMessageId: "photo" });
    expect(mocks.reply).not.toHaveBeenCalled();
    expect(mocks.eventUpdate).toHaveBeenCalled();
  });
  it("does nothing for an already processed event", async () => {
    mocks.eventFind.mockResolvedValue({ id: "event", workspaceId, processedAt: new Date(), payload: {} });
    await processWebhookEvent("event", config);
    expect(mocks.accountFind).not.toHaveBeenCalled(); expect(mocks.messageCreate).not.toHaveBeenCalled();
  });
  it("stores delivery updates only for the number in this workspace and does not regress read messages", async () => {
    mocks.eventFind.mockResolvedValue({ id: "event", workspaceId, processedAt: null, payload: { entry: [{ changes: [{ value: { metadata: { phone_number_id: "11" }, statuses: [{ id: "wamid.test", status: "delivered", timestamp: "1700000000" }] } }, { value: { metadata: { phone_number_id: "22" }, statuses: [{ id: "foreign", status: "read", timestamp: "1700000000" }] } }] }] } });
    await processWebhookEvent("event", config);
    expect(mocks.statusUpsert).toHaveBeenCalledTimes(1);
    expect(mocks.messageUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ workspaceId, whatsappPhoneNumberId: "11", providerMessageId: "wamid.test", deliveryStatus: { in: ["SENDING", "SENT"] } }) }));
  });
});
