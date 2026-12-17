import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import type { AppConfig } from "../src/config.js";

const base = {
  NODE_ENV: "development",
  WEB_ORIGIN: "http://localhost:3000",
  JWT_ACCESS_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32),
} as AppConfig;

describe("credentialed CORS", () => {
  it("exposes a lightweight health endpoint", async () => {
    const app = await buildApp(base);
    try { const response = await app.inject("/health"); expect(response.statusCode).toBe(200); expect(response.json()).toEqual({ status: "ok" }); }
    finally { await app.close(); }
  });
  it("returns validation errors for invalid flow requests and allows DELETE preflight", async () => {
    const app = await buildApp(base);
    try {
      const token = app.jwt.sign({ sub: "user", workspaceId: "00000000-0000-0000-0000-000000000001", role: "OWNER" }, { expiresIn: "15m" });
      const invalid = await app.inject({ method: "POST", url: "/api/v1/flows", headers: { authorization: `Bearer ${token}` }, payload: { keyword: "", replyMessage: "" } });
      expect(invalid.statusCode).toBe(400);
      const preflight = await app.inject({ method: "OPTIONS", url: "/api/v1/contacts/abc", headers: { origin: "http://localhost:3000", "access-control-request-method": "DELETE" } });
      expect(preflight.headers["access-control-allow-methods"]).toContain("DELETE");
    } finally { await app.close(); }
  });
  it("allows each development origin and rejects an unrelated origin", async () => {
    const app = await buildApp(base);
    try {
      for (const origin of ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:3100", "http://127.0.0.1:3100"]) {
        const response = await app.inject({ method: "OPTIONS", url: "/api/v1/auth/login", headers: { origin, "access-control-request-method": "POST" } });
        expect(response.headers["access-control-allow-origin"]).toBe(origin);
        expect(response.headers["access-control-allow-credentials"]).toBe("true");
      }
      const rejected = await app.inject({ method: "OPTIONS", url: "/api/v1/auth/login", headers: { origin: "http://example.com", "access-control-request-method": "POST" } });
      expect(rejected.headers["access-control-allow-origin"]).toBeUndefined();
    } finally { await app.close(); }
  });

  it("honors a configured allowlist instead of development defaults", async () => {
    const app = await buildApp({ ...base, CORS_ORIGINS: " https://example.com, https://app.example.com " });
    try {
      const allowed = await app.inject({ method: "GET", url: "/health", headers: { origin: "https://app.example.com" } });
      const rejected = await app.inject({ method: "GET", url: "/health", headers: { origin: "http://localhost:3100" } });
      expect(allowed.headers["access-control-allow-origin"]).toBe("https://app.example.com");
      expect(allowed.headers["access-control-allow-credentials"]).toBe("true");
      expect(rejected.headers["access-control-allow-origin"]).toBeUndefined();
    } finally { await app.close(); }
  });
});
