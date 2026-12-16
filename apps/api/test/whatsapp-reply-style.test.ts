import { describe, expect, it } from "vitest";
import { MockLlmProvider } from "../src/ai/provider.js";

describe("WhatsApp AI reply style", () => {
  it("keeps mock replies under 60 words and does not repeat the customer question", async () => {
    const question = "What services do you offer?";
    const reply = await new MockLlmProvider().generate({ system: "", knowledge: "Services: website design and WhatsApp campaign setup for Indian businesses.", history: [{ role: "user", content: question }], maxTokens: 250 });
    expect(reply.content.split(/\s+/).length).toBeLessThanOrEqual(60);
    expect(reply.content).not.toContain(question);
    expect(reply.content).toMatch(/quick call|name and number/i);
  });
});
