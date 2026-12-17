import { afterEach, describe, expect, it, vi } from "vitest";
import { encryptSecret } from "../src/whatsapp/crypto.js";
import { SendError, sendTextToMeta } from "../src/whatsapp/send-message.js";
import type { AppConfig } from "../src/config.js";

const key = "11".repeat(32);
const encrypted = encryptSecret("test-token-only", key);
const account = { phoneNumberId: "123", encryptedAccessToken: encrypted.ciphertext, tokenIv: encrypted.iv, tokenAuthTag: encrypted.authTag };
const config = { TOKEN_ENCRYPTION_KEY: key, META_GRAPH_API_VERSION: "v23.0" } as AppConfig;
afterEach(() => vi.unstubAllGlobals());

describe("Meta text delivery", () => {
  it("posts only to the fixed Meta host and returns Meta's message ID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ messages: [{ id: "wamid.test" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendTextToMeta(config, account, "+919000000001", "Hello" )).toBe("wamid.test");
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://graph.facebook.com/v23.0/123/messages");
    expect(JSON.parse(options.body)).toMatchObject({ messaging_product: "whatsapp", to: "919000000001", text: { body: "Hello" } });
    expect(options.redirect).toBe("error");
  });
  it("distinguishes rejected from uncertain delivery without exposing the response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("sensitive provider detail", { status: 400 })));
    await expect(sendTextToMeta(config, account, "+919000000001", "Hi")).rejects.toMatchObject({ uncertain: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network detail")));
    await expect(sendTextToMeta(config, account, "+919000000001", "Hi")).rejects.toEqual(new SendError(true));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
    await expect(sendTextToMeta(config, account, "+919000000001", "Hi")).rejects.toMatchObject({ uncertain: true });
  });
});
