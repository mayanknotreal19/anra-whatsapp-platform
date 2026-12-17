import { buildApp } from "./app.js";
import { getConfig, type AppConfig } from "./config.js";
import { prisma } from "./prisma.js";
import { startWebhookWorker } from "./whatsapp/queue.js";
import { startCampaignWorker } from "./marketing/campaign-queue.js";

let config: AppConfig;
try { config = getConfig(); }
catch (error) { console.error(error instanceof Error ? error.message : "Invalid API configuration."); process.exit(1); }
const app = await buildApp(config);
const worker = startWebhookWorker(config.REDIS_URL, config);
const campaignWorker = startCampaignWorker(config);
await app.listen({ port: config.PORT, host: "0.0.0.0" });
const stop = async () => { await worker.close(); await campaignWorker.close(); await app.close(); await prisma.$disconnect(); process.exit(0); };
process.on("SIGTERM", stop); process.on("SIGINT", stop);
