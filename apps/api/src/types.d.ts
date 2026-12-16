import "fastify";
import "@fastify/jwt";
import type { AppConfig } from "./config.js";

declare module "fastify" {
  interface FastifyInstance { config: AppConfig; authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>; }
  interface FastifyRequest { rawBody?: Buffer; }
}
declare module "@fastify/jwt" { interface FastifyJWT { user: { sub: string; workspaceId: string; role: string; email: string; name: string; workspaceName: string; iat?: number; exp?: number; }; } }
