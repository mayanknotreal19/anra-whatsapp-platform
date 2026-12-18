import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const random = () => randomBytes(32).toString("hex");
let env = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
const dbPassword = random();
const values = { POSTGRES_PASSWORD: dbPassword, DATABASE_URL: `postgresql://anra:${dbPassword}@postgres:5432/anra?schema=public`, JWT_ACCESS_SECRET: random(), JWT_REFRESH_SECRET: random(), TOKEN_ENCRYPTION_KEY: random(), DEMO_PASSWORD: random(), META_APP_SECRET: "", META_WEBHOOK_VERIFY_TOKEN: "" };
for (const [key, value] of Object.entries(values)) env = env.replace(new RegExp(`^${key}=.*$`, "m"), () => `${key}=${value}`);
try {
  writeFileSync(new URL("../.env", import.meta.url), env, { flag: "wx", mode: 0o600 });
  console.log("Created .env with new local credentials. Open it privately to find the demo login.");
} catch (error) {
  if (error.code === "EEXIST") console.error(".env already exists; it was not changed.");
  else throw error;
  process.exitCode = 1;
}
