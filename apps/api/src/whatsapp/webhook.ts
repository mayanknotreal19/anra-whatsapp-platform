import { createHmac, timingSafeEqual } from "node:crypto";

export const verifyMetaSignature = (rawBody: Buffer, receivedSignature: string | undefined, appSecret: string): boolean => {
  if (!receivedSignature?.startsWith("sha256=") || !appSecret) return false;
  const expected = `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
  const actualBuffer = Buffer.from(receivedSignature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
};

type WebhookMessage = { id?: string; from?: string; type?: string; text?: { body?: string }; referral?: { source_id?: string; source_url?: string; headline?: string } };
export type WebhookChange = { phoneNumberId: string; entryId?: string; change: Record<string, unknown>; messages: WebhookMessage[] };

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
      const { metadata, messages } = value as { metadata?: { phone_number_id?: unknown }; messages?: unknown };
      if (typeof metadata?.phone_number_id !== "string" || !metadata.phone_number_id) continue;
      result.push({ phoneNumberId: metadata.phone_number_id, entryId: typeof id === "string" ? id : undefined, change: change as Record<string, unknown>, messages: Array.isArray(messages) ? messages.filter((message): message is WebhookMessage => Boolean(message) && typeof message === "object") : [] });
    }
  }
  return result;
}

export const getPhoneNumberId = (payload: unknown): string | null => getWebhookChanges(payload)[0]?.phoneNumberId ?? null;
