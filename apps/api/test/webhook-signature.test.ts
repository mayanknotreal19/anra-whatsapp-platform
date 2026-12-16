import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyMetaSignature } from "../src/whatsapp/webhook.js";

describe("Meta webhook signatures", () => {
  it("accepts the expected SHA-256 signature and rejects altered requests", () => {
    const body = Buffer.from('{"object":"whatsapp_business_account"}');
    const secret = "test-app-secret";
    const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
    expect(verifyMetaSignature(body, signature, secret)).toBe(true);
    expect(verifyMetaSignature(Buffer.from("altered"), signature, secret)).toBe(false);
  });
});
