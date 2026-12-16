import { z } from "zod";

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().url(),
  WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
  CORS_ORIGINS: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  TOKEN_ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/, "must be a 32-byte hexadecimal key"),
  REDIS_URL: z.string().url(),
  META_APP_SECRET: z.string().optional().default(""),
  META_GRAPH_API_VERSION: z.string().regex(/^v\d+\.\d+$/).default("v23.0"),
  META_WEBHOOK_VERIFY_TOKEN: z.string().optional().default(""),
  LLM_PROVIDER: z.enum(["mock", "openai", "gemini"]).default("mock"),
  LLM_API_KEY: z.string().optional().default(""),
  LLM_MODEL: z.string().default("gemini-2.5-flash"),
  AI_REPLY_MAX_TOKENS: z.coerce.number().int().min(32).max(1000).default(250),
  AI_REPLY_COST_MINOR_UNITS: z.coerce.number().int().min(0).default(25),
  WHATSAPP_MODE: z.enum(["mock", "live"]).default("mock"),
  MESSAGE_PRICE_MINOR_UNITS: z.coerce.number().int().min(0).default(50),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development")
});

export type AppConfig = z.infer<typeof configSchema>;
export const getConfig = (): AppConfig => configSchema.parse(process.env);
