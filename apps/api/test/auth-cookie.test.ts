import Fastify from "fastify";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import { describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";

const db = vi.hoisted(() => ({ create: vi.fn(), updateMany: vi.fn() }));
vi.mock("../src/prisma.js", () => ({ prisma: { refreshToken: { create: db.create, updateMany: db.updateMany } } }));
vi.mock("../src/auth/service.js", () => ({ AuthService: class { async login() { return { userId: "user", workspaceId: "workspace", role: "OWNER", email: "test@example.com", name: "Test", workspaceName: "Test" }; } } }));
import { authRoutes } from "../src/auth/routes.js";

describe("refresh cookie attributes", () => {
  for (const mode of ["development", "production"] as const) it(`sets and clears the ${mode} cookie consistently`, async () => {
    const app = Fastify(); app.decorate("config", { NODE_ENV: mode, WEB_ORIGIN: "http://localhost:3000" } as AppConfig); app.decorate("authenticate", async () => {});
    await app.register(cookie); await app.register(jwt, { secret: "a".repeat(32) });
    await app.register(jwt, { secret: "b".repeat(32), namespace: "refresh", jwtVerify: "refreshVerify", jwtSign: "refreshSign", cookie: { cookieName: "anra_refresh", signed: false } });
    await app.register(authRoutes); db.create.mockResolvedValue({}); db.updateMany.mockResolvedValue({ count: 1 });
    try {
      const login = await app.inject({ method: "POST", url: "/login", payload: { email: "test@example.com", password: "password" } });
      expect(login.statusCode).toBe(200);
      const setCookie = String(login.headers["set-cookie"]);
      const rejected = await app.inject({ method: "POST", url: "/logout", headers: { cookie: setCookie.split(";")[0], origin: "https://attacker.invalid" } });
      expect(rejected.statusCode).toBe(403);
      const logout = await app.inject({ method: "POST", url: "/logout", headers: { cookie: setCookie.split(";")[0], origin: "http://localhost:3000" } });
      const cleared = String(logout.headers["set-cookie"]);
      for (const value of [setCookie, cleared]) {
        expect(value).toContain("SameSite=Lax");
        expect(value.includes("Secure")).toBe(mode === "production");
        expect(value).toContain("Path=/api/v1/auth");
      }
    } finally { await app.close(); }
  });
});
