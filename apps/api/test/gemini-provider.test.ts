import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";
import { GeminiProvider } from "../src/ai/provider.js";

describe("Gemini provider", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("calls generateContent with a server-side API key and maps the response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "We can help with your campaign. Would you like a quick call?" }] } }], usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 14 } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const config = { LLM_API_KEY: "test-gemini-key", LLM_MODEL: "gemini-2.5-flash" } as AppConfig;
    const reply = await new GeminiProvider(config).generate({ system: "Follow workspace rules.", knowledge: "Services: campaign setup.", history: [{ role: "user", content: "Can you help?" }], maxTokens: 60 });
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("models/gemini-2.5-flash:generateContent"), expect.objectContaining({ method: "POST", headers: expect.objectContaining({ "x-goog-api-key": "test-gemini-key" }) }));
    expect(reply).toMatchObject({ content: "We can help with your campaign. Would you like a quick call?", promptTokens: 12, completionTokens: 14 });
  });
});
