import { describe, expect, it } from "vitest";
import { getConfig } from "../src/config.js";

const valid = { DATABASE_URL: "postgresql://user:password@localhost:5432/anra", REDIS_URL: "redis://localhost:6379", JWT_ACCESS_SECRET: "a".repeat(32), JWT_REFRESH_SECRET: "b".repeat(32), TOKEN_ENCRYPTION_KEY: "ab".repeat(32) };

describe("API environment", () => {
  it("lists each missing startup requirement without exposing values", () => {
    expect(() => getConfig({})).toThrow(/DATABASE_URL[\s\S]*JWT_ACCESS_SECRET[\s\S]*JWT_REFRESH_SECRET[\s\S]*TOKEN_ENCRYPTION_KEY[\s\S]*REDIS_URL/);
    expect(() => getConfig({ ...valid, JWT_ACCESS_SECRET: "secret-value" })).toThrow("JWT_ACCESS_SECRET: is required and must contain at least 32 characters");
    try { getConfig({ ...valid, JWT_ACCESS_SECRET: "secret-value" }); } catch (error) { expect(String(error)).not.toContain("secret-value"); }
  });
  it("requires Meta webhook secrets in live WhatsApp mode", () => {
    expect(() => getConfig({ ...valid, WHATSAPP_MODE: "live" })).toThrow(/META_APP_SECRET[\s\S]*META_WEBHOOK_VERIFY_TOKEN/);
    expect(getConfig({ ...valid, WHATSAPP_MODE: "live", META_APP_SECRET: "secret", META_WEBHOOK_VERIFY_TOKEN: "token" }).WHATSAPP_MODE).toBe("live");
  });
  it("requires an API key for a real AI provider but not mock mode", () => {
    expect(getConfig(valid).LLM_PROVIDER).toBe("mock");
    expect(() => getConfig({ ...valid, LLM_PROVIDER: "gemini" })).toThrow("LLM_API_KEY");
  });
  it("rejects non-PostgreSQL and non-Redis connection URLs", () => {
    expect(() => getConfig({ ...valid, DATABASE_URL: "https://example.com", REDIS_URL: "https://example.com" })).toThrow(/DATABASE_URL[\s\S]*REDIS_URL/);
  });
});
