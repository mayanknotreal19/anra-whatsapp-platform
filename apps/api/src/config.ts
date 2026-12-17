import { z } from "zod";

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().url().refine((value) => /^postgres(?:ql)?:\/\//i.test(value)),
  WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
  CORS_ORIGINS: z.string().optional().refine((value) => !value || value.split(",").every((item) => { try { const origin = item.trim(); const url = new URL(origin); return ["http:", "https:"].includes(url.protocol) && url.origin === origin && !url.username && !url.password; } catch { return false; } })),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  TOKEN_ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/, "must be a 32-byte hexadecimal key"),
  REDIS_URL: z.string().url().refine((value) => /^rediss?:\/\//i.test(value)),
  META_APP_SECRET: z.string().optional().default(""),
  META_GRAPH_API_VERSION: z.string().regex(/^v\d+\.\d+$/).default("v23.0"),
  META_EMBEDDED_SIGNUP_MODE: z.enum(["mock", "live", "disabled"]).optional(),
  META_APP_ID: z.union([z.literal(""), z.string().regex(/^\d{1,100}$/)]).optional().default(""),
  META_LOGIN_CONFIG_ID: z.union([z.literal(""), z.string().regex(/^\d{1,100}$/)]).optional().default(""),
  META_EMBEDDED_SIGNUP_GRAPH_VERSION: z.string().regex(/^v\d+\.\d+$/).default("v27.0"),
  META_WEBHOOK_VERIFY_TOKEN: z.string().optional().default(""),
  LLM_PROVIDER: z.enum(["mock", "openai", "gemini"]).default("mock"),
  LLM_API_KEY: z.string().optional().default(""),
  LLM_MODEL: z.string().default("gemini-2.5-flash"),
  AI_REPLY_MAX_TOKENS: z.coerce.number().int().min(32).max(1000).default(250),
  AI_REPLY_COST_MINOR_UNITS: z.coerce.number().int().min(0).default(25),
  WHATSAPP_MODE: z.enum(["mock", "live"]).default("mock"),
  WHATSAPP_LIVE_SEND_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  MESSAGE_PRICE_MINOR_UNITS: z.coerce.number().int().min(0).default(50),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development")
}).superRefine((config, context) => {
  if (config.WHATSAPP_MODE === "live") {
    if (!config.META_APP_SECRET.trim()) context.addIssue({ code: z.ZodIssueCode.custom, path: ["META_APP_SECRET"], message: "Required in live mode" });
    if (!config.META_WEBHOOK_VERIFY_TOKEN.trim()) context.addIssue({ code: z.ZodIssueCode.custom, path: ["META_WEBHOOK_VERIFY_TOKEN"], message: "Required in live mode" });
  }
  if (config.LLM_PROVIDER !== "mock" && !config.LLM_API_KEY.trim()) context.addIssue({ code: z.ZodIssueCode.custom, path: ["LLM_API_KEY"], message: "Required for a live AI provider" });
});

export type AppConfig = z.infer<typeof configSchema>;
const descriptions: Record<string, string> = {
  PORT: "must be a positive port number",
  DATABASE_URL: "is required and must be a PostgreSQL connection URL",
  REDIS_URL: "is required and must be a redis:// or rediss:// connection URL",
  JWT_ACCESS_SECRET: "is required and must contain at least 32 characters",
  JWT_REFRESH_SECRET: "is required and must contain at least 32 characters",
  TOKEN_ENCRYPTION_KEY: "is required and must be a 64-character hexadecimal key",
  WEB_ORIGIN: "must be a valid browser origin URL",
  CORS_ORIGINS: "must contain only exact comma-separated HTTP(S) origins",
  META_APP_SECRET: "is required when WHATSAPP_MODE=live",
  META_WEBHOOK_VERIFY_TOKEN: "is required when WHATSAPP_MODE=live",
  META_GRAPH_API_VERSION: "must look like v23.0",
  META_EMBEDDED_SIGNUP_MODE: "must be mock, live, or disabled",
  META_APP_ID: "must be a numeric Meta app ID",
  META_LOGIN_CONFIG_ID: "must be a numeric Facebook Login for Business configuration ID",
  META_EMBEDDED_SIGNUP_GRAPH_VERSION: "must look like v27.0",
  WHATSAPP_MODE: "must be mock or live",
  LLM_PROVIDER: "must be mock, openai, or gemini",
  LLM_API_KEY: "is required when LLM_PROVIDER is openai or gemini",
  AI_REPLY_MAX_TOKENS: "must be an integer between 32 and 1000",
  AI_REPLY_COST_MINOR_UNITS: "must be a non-negative integer",
  MESSAGE_PRICE_MINOR_UNITS: "must be a non-negative integer",
  NODE_ENV: "must be development, test, or production",
};

export function getConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = configSchema.safeParse(env);
  if (parsed.success) return parsed.data;
  const errors = [...new Set(parsed.error.issues.map((issue) => {
    const name = String(issue.path[0] ?? "configuration");
    return `  - ${name}: ${descriptions[name] ?? "has an invalid value"}`;
  }))];
  throw new Error(`Invalid API configuration:\n${errors.join("\n")}\nSet these variables on the API service before starting it.`);
}
