import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import rawBody from "fastify-raw-body";
import { ZodError } from "zod";
import { getConfig, type AppConfig } from "./config.js";
import { authRoutes } from "./auth/routes.js";
import { whatsappRoutes } from "./whatsapp/routes.js";
import { aiRoutes } from "./ai/routes.js";
import { marketingRoutes } from "./marketing/routes.js";
import { conversationRoutes } from "./whatsapp/conversations.js";

export async function buildApp(config: AppConfig = getConfig()) {
  // Automatic request logs include query strings, which can contain webhook tokens.
  const app = Fastify({ logger: { level: config.NODE_ENV === "production" ? "info" : "warn" }, disableRequestLogging: true, requestIdHeader: "x-request-id" });
  app.decorate("config", config);
  await app.register(helmet);
  const developmentOrigins = ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:3100", "http://127.0.0.1:3100"];
  const origins = config.CORS_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean) ?? (config.NODE_ENV === "production" ? [config.WEB_ORIGIN] : developmentOrigins);
  await app.register(cors, { origin: origins, credentials: true, methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"], allowedHeaders: ["Authorization", "Content-Type"] });
  await app.register(cookie);
  await app.register(rawBody, { field: "rawBody", global: false, encoding: false, runFirst: true });
  const jwtOptions = { sign: { algorithm: "HS256" as const, iss: "anra-api", aud: "anra-web" }, verify: { algorithms: ["HS256" as const], allowedIss: "anra-api", allowedAud: "anra-web", requiredClaims: ["sub", "iss", "aud", "exp"] } };
  await app.register(jwt, { secret: config.JWT_ACCESS_SECRET, ...jwtOptions });
  await app.register(jwt, { secret: config.JWT_REFRESH_SECRET, ...jwtOptions, namespace: "refresh", jwtVerify: "refreshVerify", jwtSign: "refreshSign", cookie: { cookieName: "anra_refresh", signed: false } });
  await app.register(rateLimit, { global: true, max: 100, timeWindow: "1 minute" });
  app.decorate("authenticate", async (request, reply) => { try { await request.jwtVerify(); } catch { await reply.code(401).send({ message: "Authentication required" }); } });
  app.setErrorHandler((error, request, reply) => { if (error instanceof ZodError) return reply.code(400).send({ message: "Invalid request", issues: error.flatten() }); request.log.error({ requestId: request.id }, "Request failed"); return reply.code(500).send({ message: "Unexpected server error", requestId: request.id }); });
  app.get("/health", async () => ({ status: "ok" }));
  await app.register(authRoutes, { prefix: "/api/v1/auth" });
  await app.register(whatsappRoutes, { prefix: "/api/v1/whatsapp" });
  await app.register(aiRoutes, { prefix: "/api/v1" });
  await app.register(marketingRoutes, { prefix: "/api/v1" });
  await app.register(conversationRoutes, { prefix: "/api/v1" });
  return app;
}
