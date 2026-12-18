import { afterEach, describe, expect, it, vi } from "vitest";
import { GeminiProvider, OpenAiProvider } from "../src/ai/provider.js";
import type { AppConfig } from "../src/config.js";

const config = { LLM_API_KEY: "test-key", LLM_MODEL: "test-model" } as AppConfig;
const request = { system: "Help", knowledge: "Info", history: [{ role: "user" as const, content: "Please call me" }], maxTokens: 100 };
afterEach(() => vi.unstubAllGlobals());

describe("real provider tool calls", () => {
  it("sends OpenAI tool definitions and validates returned arguments", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: null, tool_calls: [{ function: { name: "save_lead", arguments: JSON.stringify({ name: "Asha", phone: "+910000000002", need: "Pricing" }) } }] } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await new OpenAiProvider(config).generate(request);
    expect(result.toolCalls).toEqual([{ name: "save_lead", arguments: { name: "Asha", phone: "+910000000002", need: "Pricing" } }]);
    expect(result.content).toBeTruthy();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).tools.map((tool: { function: { name: string } }) => tool.function.name)).toEqual(["save_lead", "tag_contact", "request_human_handoff"]);
  });
  it("sends Gemini declarations and handles multiple function calls", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ functionCall: { name: "tag_contact", args: { tag: "prospect" } } }, { functionCall: { name: "request_human_handoff", args: { reason: "Requested a person" } } }] } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await new GeminiProvider(config).generate(request);
    expect(result.toolCalls.map((call) => call.name)).toEqual(["tag_contact", "request_human_handoff"]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).tools[0].functionDeclarations).toHaveLength(3);
  });
  it("rejects malformed calls before any action can execute", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ functionCall: { name: "save_lead", args: { name: "Asha" } } }] } }] }), { status: 200 })));
    await expect(new GeminiProvider(config).generate(request)).rejects.toThrow("invalid action");
  });
});
