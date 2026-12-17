import { createHash, randomBytes } from "node:crypto";
import { Redis } from "ioredis";

export type SignupMode = "mock" | "live";
export type SignupOwner = { userId: string; workspaceId: string; mode: SignupMode };
let connection: Redis | undefined;
let connectionUrl: string | undefined;
const keyFor = (state: string) => `anra:whatsapp:signup:${createHash("sha256").update(state).digest("hex")}`;
const identity = (owner: SignupOwner) => JSON.stringify(owner);
function store(redisUrl: string) {
  if (!connection || connectionUrl !== redisUrl) {
    connection = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 5000, retryStrategy: () => null });
    // The route reports store failures without logging connection strings.
    connection.on("error", () => {});
    connectionUrl = redisUrl;
  }
  return connection;
}
export async function issueSignupState(redisUrl: string, owner: SignupOwner): Promise<string> {
  const state = randomBytes(32).toString("base64url");
  const result = await store(redisUrl).set(keyFor(state), identity(owner), "EX", 600, "NX");
  if (result !== "OK") throw new Error("Unable to prepare signup session");
  return state;
}
export async function consumeSignupState(redisUrl: string, state: string, owner: SignupOwner): Promise<boolean> {
  const result = await store(redisUrl).eval("local value = redis.call('GET', KEYS[1]); if value == ARGV[1] then redis.call('DEL', KEYS[1]); return 1 end; return 0", 1, keyFor(state), identity(owner));
  return result === 1;
}
export function closeSignupStateStore() { if (connection) connection.disconnect(); connection = undefined; connectionUrl = undefined; }
