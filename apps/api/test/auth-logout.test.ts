import Fastify from "fastify";
import cookie from "@fastify/cookie";
import { createHash } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";

const mocks = vi.hoisted(() => ({ revoke: vi.fn() }));
vi.mock("../src/prisma.js", () => ({ prisma: { refreshToken: { updateMany: mocks.revoke } } }));
import { authRoutes } from "../src/auth/routes.js";

beforeEach(() => { vi.resetAllMocks(); mocks.revoke.mockResolvedValue({ count: 1 }); });
it("revokes the hashed refresh cookie on logout and clears it", async () => {
  const app = Fastify();
  app.decorate("config", { NODE_ENV: "development" } as AppConfig);
  app.decorate("authenticate", async () => {});
  await app.register(cookie);
  await app.register(authRoutes);
  try {
    const response = await app.inject({ method: "POST", url: "/logout", headers: { cookie: "anra_refresh=secret-token", origin: "http://localhost:3000" } });
    expect(response.statusCode).toBe(204);
    expect(mocks.revoke).toHaveBeenCalledWith({ where: { tokenHash: createHash("sha256").update("secret-token").digest("hex"), revokedAt: null }, data: { revokedAt: expect.any(Date) } });
    expect(response.headers["set-cookie"]).toContain("anra_refresh=");
    await app.inject({ method: "POST", url: "/logout", headers: { origin: "http://localhost:3000" } });
    expect(mocks.revoke).toHaveBeenCalledTimes(1);
  } finally { await app.close(); }
});
