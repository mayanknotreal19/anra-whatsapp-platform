import type { FastifyInstance, FastifyReply } from "fastify";
import { loginSchema, signUpSchema } from "@anra/shared";
import { ZodError } from "zod";
import { createHash, randomUUID } from "node:crypto";
import { AuthService, type SessionIdentity } from "./service.js";
import { prisma } from "../prisma.js";

const REFRESH_COOKIE = "anra_refresh";
type TokenPayload = { sub: string; workspaceId: string; role: string; email: string; name: string; workspaceName: string; jti?: string };
type RefreshReply = FastifyReply & { refreshSign: (payload: TokenPayload, options: { expiresIn: string }) => Promise<string> };
type RefreshRequest = { refreshVerify: (options: { onlyCookie: true }) => Promise<TokenPayload> };
const hashRefreshToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function authRoutes(app: FastifyInstance) {
  const service = new AuthService(prisma);
  const cookieOptions = { httpOnly: true, sameSite: app.config.NODE_ENV === "production" ? "none" as const : "lax" as const, secure: app.config.NODE_ENV === "production", path: "/api/v1/auth" };
  const issue = async (identity: SessionIdentity, reply: FastifyReply) => {
    const payload: TokenPayload = { sub: identity.userId, workspaceId: identity.workspaceId, role: identity.role, email: identity.email, name: identity.name, workspaceName: identity.workspaceName, jti: randomUUID() };
    const accessToken = await reply.jwtSign(payload, { expiresIn: "15m" });
    const refreshToken = await (reply as RefreshReply).refreshSign(payload, { expiresIn: "7d" });
    await prisma.refreshToken.create({ data: { userId: identity.userId, tokenHash: hashRefreshToken(refreshToken), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } });
    reply.setCookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 });
    return { accessToken, user: { id: identity.userId, email: identity.email, name: identity.name, workspaceId: identity.workspaceId, workspaceName: identity.workspaceName, role: identity.role } };
  };

  app.post("/signup", { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (request, reply) => {
    try { return reply.code(201).send(await issue(await service.signUp(signUpSchema.parse(request.body)), reply)); }
    catch (error) { if (error instanceof ZodError) return reply.code(400).send({ message: "Invalid signup details", issues: error.flatten() }); if ((error as { code?: string }).code === "P2002") return reply.code(409).send({ message: "Email already registered" }); throw error; }
  });

  app.post("/login", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    try { const identity = await service.login(loginSchema.parse(request.body)); if (!identity) return reply.code(401).send({ message: "Invalid email or password" }); return reply.send(await issue(identity, reply)); }
    catch (error) { if (error instanceof ZodError) return reply.code(400).send({ message: "Invalid login details" }); throw error; }
  });

  app.post("/refresh", async (request, reply) => {
    const token = request.cookies[REFRESH_COOKIE];
    if (!token) return reply.code(401).send({ message: "Refresh token required" });
    try {
      const payload = await (request as unknown as RefreshRequest).refreshVerify({ onlyCookie: true });
      const revoked = await prisma.refreshToken.updateMany({ where: { userId: payload.sub, tokenHash: hashRefreshToken(token), revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date() } });
      if (revoked.count !== 1) throw new Error("Refresh token not recognised");
      return reply.send(await issue({ userId: payload.sub, workspaceId: payload.workspaceId, role: payload.role as SessionIdentity["role"], email: payload.email, name: payload.name, workspaceName: payload.workspaceName }, reply));
    } catch (error) {
      request.log.warn({ error, reason: error instanceof Error ? error.message : "unknown" }, "refresh token rejected");
      reply.clearCookie(REFRESH_COOKIE, cookieOptions);
      return reply.code(401).send({ message: "Invalid or expired refresh token" });
    }
  });

  app.post("/logout", async (request, reply) => {
    const token = request.cookies[REFRESH_COOKIE];
    if (token) await prisma.refreshToken.updateMany({ where: { tokenHash: hashRefreshToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
    reply.clearCookie(REFRESH_COOKIE, cookieOptions);
    return reply.code(204).send();
  });
  app.get("/me", { onRequest: [app.authenticate] }, async (request) => ({ user: request.user }));
}
