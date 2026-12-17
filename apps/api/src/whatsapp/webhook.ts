import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const timestamp = z.string().regex(/^\d{1,12}$/);
const messageSchema = z.object({ id: z.string().min(1).max(256), from: z.string().regex(/^\d{8,15}$/), timestamp }).passthrough();
const statusSchema = z.object({ id: z.string().min(1).max(256), timestamp }).passthrough();
const payloadSchema = z.object({ entry: z.array(z.object({ id: z.string().optional(), time: z.number().int().optional(), changes: z.array(z.object({ field: z.string().optional(), value: z.object({ metadata: z.object({ phone_number_id: z.string().regex(/^\d{1,100}$/) }).passthrough().optional(), event: z.string().min(1).max(100).optional(), messages: z.array(messageSchema).max(1000).optional(), statuses: z.array(statusSchema).max(1000).optional() }).passthrough() }).passthrough()).min(1).max(1000) }).passthrough()).min(1).max(1000) }).passthrough();

export function isFreshWebhookPayload(payload: unknown, now = Date.now()): boolean {
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success) return false;
  const oldest = now - 7 * 24 * 60 * 60 * 1000;
  const latest = now + 5 * 60 * 1000;
  return parsed.data.entry.every((entry) => entry.changes.every(({ field, value }) => {
    if (field === "account_update") {
      const time = Number(entry.time) * 1000;
      return Boolean(entry.id && /^\d{1,100}$/.test(entry.id) && value.event && Number.isSafeInteger(time) && time >= oldest && time <= latest);
    }
    if (!value.metadata) return false;
    return [...(value.messages ?? []), ...(value.statuses ?? [])].every((event) => {
      const time = Number(event.timestamp) * 1000;
      return Number.isSafeInteger(time) && time >= oldest && time <= latest;
    });
  }));
}

export const verifyMetaSignature = (rawBody: Buffer, receivedSignature: string | undefined, appSecret: string): boolean => {
  if (!receivedSignature?.startsWith("sha256=") || !appSecret) return false;
  const expected = `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
  const actualBuffer = Buffer.from(receivedSignature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
};

type WebhookMessage = { id?: string; from?: string; timestamp?: string; type?: string; text?: { body?: string }; referral?: { source_id?: string; source_url?: string; headline?: string } };
type WebhookStatus = { id?: string; status?: string; timestamp?: string };
export type WebhookChange = { phoneNumberId: string; entryId?: string; change: Record<string, unknown>; messages: WebhookMessage[]; statuses: WebhookStatus[] };

export function getWebhookChanges(payload: unknown): WebhookChange[] {
  if (!payload || typeof payload !== "object") return [];
  const entries = (payload as { entry?: unknown }).entry;
  if (!Array.isArray(entries)) return [];
  const result: WebhookChange[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const { id, changes } = entry as { id?: unknown; changes?: unknown };
    if (!Array.isArray(changes)) continue;
    for (const change of changes) {
      if (!change || typeof change !== "object") continue;
      const value = (change as { value?: unknown }).value;
      if (!value || typeof value !== "object") continue;
      const { metadata, messages, statuses } = value as { metadata?: { phone_number_id?: unknown }; messages?: unknown; statuses?: unknown };
      if (typeof metadata?.phone_number_id !== "string" || !metadata.phone_number_id) continue;
      result.push({ phoneNumberId: metadata.phone_number_id, entryId: typeof id === "string" ? id : undefined, change: change as Record<string, unknown>, messages: Array.isArray(messages) ? messages.filter((message): message is WebhookMessage => Boolean(message) && typeof message === "object") : [], statuses: Array.isArray(statuses) ? statuses.filter((status): status is WebhookStatus => Boolean(status) && typeof status === "object") : [] });
    }
  }
  return result;
}

export const getPhoneNumberId = (payload: unknown): string | null => getWebhookChanges(payload)[0]?.phoneNumberId ?? null;
