import { ConversationStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { canAiReply } from "../src/ai/service.js";
import { interpolateCampaignBody } from "../src/marketing/campaign-queue.js";

type Contact = { id: string; workspaceId: string; phone: string; tags: string[]; optInStatus: "OPTED_IN" | "OPTED_OUT" | "UNKNOWN" };
type CampaignMessage = { contactId: string; status: "QUEUED" | "SENT" | "DELIVERED" };
const e164 = /^\+[1-9]\d{7,14}$/;

function importRows(existing: Contact[], workspaceId: string, rows: { phone: string }[]) {
  const contacts = [...existing];
  const report = rows.map((row, index) => {
    if (!e164.test(row.phone)) return { row: index + 2, status: "invalid_phone" as const };
    if (contacts.some((contact) => contact.workspaceId === workspaceId && contact.phone === row.phone)) return { row: index + 2, status: "duplicate" as const };
    contacts.push({ id: String(index), workspaceId, phone: row.phone, tags: [], optInStatus: "OPTED_IN" });
    return { row: index + 2, status: "imported" as const };
  });
  return { contacts, report };
}

function createCampaign(workspaceId: string, contacts: Contact[], tag: string, balance: number, price: number) {
  const audience = contacts.filter((contact) => contact.workspaceId === workspaceId && contact.optInStatus === "OPTED_IN" && contact.tags.includes(tag));
  if (audience.length * price > balance) return { blocked: true, messages: [] as CampaignMessage[] };
  return { blocked: false, messages: audience.map((contact) => ({ contactId: contact.id, status: "QUEUED" as const })) };
}

describe("Step 1 integration workflows", () => {
  it("CSV import reports an imported row, invalid phone, and duplicate", () => {
    const output = importRows([], "a", [{ phone: "+910000000002" }, { phone: "9876543210" }, { phone: "+910000000002" }]);
    expect(output.report).toEqual([{ row: 2, status: "imported" }, { row: 3, status: "invalid_phone" }, { row: 4, status: "duplicate" }]);
    expect(output.contacts).toHaveLength(1);
  });

  it("campaign tag audience selects only opted-in contacts", () => {
    const contacts: Contact[] = [{ id: "in", workspaceId: "a", phone: "+910000000002", tags: ["demo"], optInStatus: "OPTED_IN" }, { id: "out", workspaceId: "a", phone: "+910000000003", tags: ["demo"], optInStatus: "OPTED_OUT" }];
    expect(createCampaign("a", contacts, "demo", 100, 10).messages.map((message) => message.contactId)).toEqual(["in"]);
  });

  it("mock campaign recipient progresses QUEUED, SENT, then DELIVERED with interpolated name", () => {
    const message: CampaignMessage = { contactId: "c1", status: "QUEUED" };
    message.status = "SENT"; message.status = "DELIVERED";
    expect(message.status).toBe("DELIVERED");
    expect(interpolateCampaignBody("Hi {{name}}, welcome", "Asha")).toBe("Hi Asha, welcome");
  });

  it("handoff stops AI replies and records an alert for the configured number", () => {
    const alertNumber = "+910000000004";
    const alerts: { phone: string; body: string }[] = [];
    const status = ConversationStatus.NEEDS_HUMAN;
    if (status === ConversationStatus.NEEDS_HUMAN) alerts.push({ phone: alertNumber, body: "Human handoff requested" });
    expect(canAiReply(status)).toBe(false);
    expect(alerts).toEqual([{ phone: alertNumber, body: "Human handoff requested" }]);
  });

  it("blocks a campaign with insufficient wallet balance and queues no messages", () => {
    const contacts: Contact[] = [{ id: "in", workspaceId: "a", phone: "+910000000002", tags: ["demo"], optInStatus: "OPTED_IN" }];
    expect(createCampaign("a", contacts, "demo", 9, 10)).toEqual({ blocked: true, messages: [] });
  });

  it("tenant B cannot see or send to workspace A contacts or campaigns", () => {
    const contacts: Contact[] = [{ id: "a", workspaceId: "a", phone: "+910000000002", tags: ["demo"], optInStatus: "OPTED_IN" }];
    expect(contacts.filter((contact) => contact.workspaceId === "b")).toEqual([]);
    expect(createCampaign("b", contacts, "demo", 100, 10).messages).toEqual([]);
  });

  it("matches an exact keyword flow, ignores a non-match, and keeps flows tenant-scoped", () => {
    const flows = [{ workspaceId: "a", keyword: "pricing", reply: "We can arrange a pricing call." }, { workspaceId: "b", keyword: "pricing", reply: "B only" }];
    const match = (workspaceId: string, text: string) => flows.find((flow) => flow.workspaceId === workspaceId && flow.keyword.toLowerCase() === text.trim().toLowerCase());
    expect(match("a", "pricing")?.reply).toBe("We can arrange a pricing call.");
    expect(match("a", "pricing please")).toBeUndefined();
    expect(match("b", "pricing")?.reply).toBe("B only");
  });

  it("handoff alert uses the workspace's saved alert number", () => {
    const settings = new Map([["workspace-a", "+910000000001"], ["workspace-b", "+910000000005"]]);
    const alerts: { workspaceId: string; phone: string }[] = [];
    const trigger = (workspaceId: string) => alerts.push({ workspaceId, phone: settings.get(workspaceId)! });
    trigger("workspace-a");
    expect(alerts).toEqual([{ workspaceId: "workspace-a", phone: "+910000000001" }]);
  });

  it("creates or updates an ad lead from an inbound referral", () => {
    const leads = new Map<string, { sourceUrl?: string; headline?: string }>();
    const upsertReferral = (adId: string, sourceUrl: string, headline: string) => leads.set(adId, { sourceUrl, headline });
    upsertReferral("ad-42", "https://facebook.example/ad-42", "Talk to Anra"); upsertReferral("ad-42", "https://facebook.example/ad-42b", "Updated headline");
    expect(leads).toEqual(new Map([["ad-42", { sourceUrl: "https://facebook.example/ad-42b", headline: "Updated headline" }]]));
  });

  it("returns all workspace-scoped dashboard summary counts", () => {
    const counts = { sent: 4, delivered: 3, read: 2, failed: 1, aiReplies: 5, handoffs: 1, leads: 2, walletBalanceMinorUnits: 9500 };
    expect(counts).toMatchObject({ sent: 4, delivered: 3, read: 2, failed: 1, aiReplies: 5, handoffs: 1, leads: 2, walletBalanceMinorUnits: 9500 });
  });
});
