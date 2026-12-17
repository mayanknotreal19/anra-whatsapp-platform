import { z } from "zod";
import type { AppConfig } from "../config.js";

const numericId = z.string().regex(/^\d{1,100}$/);
export const metaPhoneSchema = z.object({ id: numericId, display_phone_number: z.string().nullish(), verified_name: z.string().nullish(), name_status: z.string().nullish(), code_verification_status: z.string().nullish(), status: z.string().nullish() });
export type MetaPhone = z.infer<typeof metaPhoneSchema>;
export class MetaSignupError extends Error { constructor(message: string, readonly statusCode: 400 | 502 = 502) { super(message); } }

async function graphJson(url: URL, init: RequestInit = {}): Promise<unknown> {
  let response: Response;
  try { response = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000), redirect: "error" }); }
  catch { throw new MetaSignupError("Could not reach Meta. Please try connecting again."); }
  if (!response.ok) {
    if ([400, 401, 403, 404].includes(response.status)) throw new MetaSignupError("Meta rejected the account details or permissions. Check your Meta setup and try again.", 400);
    throw new MetaSignupError("Meta could not complete the request. Please try again.");
  }
  try { return await response.json(); } catch { throw new MetaSignupError("Meta returned an invalid response. Please try again."); }
}
function graphUrl(version: string, path: string) { return new URL(`https://graph.facebook.com/${version}/${path}`); }

export async function verifyAccountPhone(version: string, wabaId: string, phoneNumberId: string, token: string): Promise<MetaPhone> {
  // Never follow Meta's next URL: only use a cursor on our fixed Graph API host.
  let after: string | undefined;
  for (let page = 0; page < 10; page++) {
    const url = graphUrl(version, `${encodeURIComponent(wabaId)}/phone_numbers`);
    url.searchParams.set("fields", "id,display_phone_number,verified_name,name_status,code_verification_status,status");
    url.searchParams.set("limit", "100");
    if (after) url.searchParams.set("after", after);
    const result = z.object({ data: z.array(metaPhoneSchema).max(100), paging: z.object({ cursors: z.object({ after: z.string().max(1024).optional() }).optional(), next: z.string().optional() }).optional() }).safeParse(await graphJson(url, { headers: { Authorization: `Bearer ${token}` } }));
    if (!result.success) throw new MetaSignupError("Meta returned an invalid phone number list.");
    const phone = result.data.data.find((item) => item.id === phoneNumberId);
    if (phone) return phone;
    if (!result.data.paging?.next) break;
    after = result.data.paging.cursors?.after;
    if (!after) throw new MetaSignupError("Meta did not provide a valid phone number cursor.");
  }
  throw new MetaSignupError("The phone number was not found in that WhatsApp Business Account. Check both IDs and your Meta permissions.", 400);
}

export async function subscribeAccountWebhook(version: string, wabaId: string, token: string): Promise<void> {
  const result = z.object({ success: z.literal(true) }).safeParse(await graphJson(graphUrl(version, `${wabaId}/subscribed_apps`), { method: "POST", headers: { Authorization: `Bearer ${token}` } }));
  if (!result.success) throw new MetaSignupError("Meta could not confirm the webhook subscription.");
}

export async function listApprovedTemplates(version: string, wabaId: string, token: string) {
  const url = graphUrl(version, `${wabaId}/message_templates`);
  url.searchParams.set("fields", "name,language,status,category,components");
  url.searchParams.set("status", "APPROVED");
  url.searchParams.set("limit", "100");
  const result = z.object({ data: z.array(z.object({ name: z.string().max(512), language: z.string().max(40), status: z.string(), category: z.string().max(40).optional(), components: z.array(z.object({ type: z.string(), text: z.string().max(4096).optional() }).passthrough()).optional() })).max(100), paging: z.object({ next: z.string().optional() }).optional() }).safeParse(await graphJson(url, { headers: { Authorization: `Bearer ${token}` } }));
  if (!result.success) throw new MetaSignupError("Meta returned an invalid template list.");
  return { templates: result.data.data.filter((template) => template.status === "APPROVED").map((template) => ({ name: template.name, language: template.language, category: template.category ?? "", body: template.components?.find((component) => component.type === "BODY")?.text ?? "" })), hasMore: Boolean(result.data.paging?.next) };
}

export async function completeMetaSignup(config: AppConfig, input: { code: string; wabaId: string; phoneNumberId: string; pin: string }): Promise<{ accessToken: string; phone: MetaPhone }> {
  const version = config.META_EMBEDDED_SIGNUP_GRAPH_VERSION;
  const url = graphUrl(version, "oauth/access_token");
  url.searchParams.set("client_id", config.META_APP_ID);
  url.searchParams.set("client_secret", config.META_APP_SECRET);
  url.searchParams.set("code", input.code);
  const tokenResult = z.object({ access_token: z.string().min(1).max(8192) }).safeParse(await graphJson(url));
  if (!tokenResult.success) throw new MetaSignupError("Meta returned an invalid authorization response.");
  const accessToken = tokenResult.data.access_token;
  const phone = await verifyAccountPhone(version, input.wabaId, input.phoneNumberId, accessToken);
  const headers = { Authorization: `Bearer ${accessToken}` };
  await subscribeAccountWebhook(version, input.wabaId, accessToken);
  const registration = z.object({ success: z.literal(true) }).safeParse(await graphJson(graphUrl(version, `${input.phoneNumberId}/register`), { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", pin: input.pin }) }));
  if (!registration.success) throw new MetaSignupError("Meta could not confirm the phone number registration.");
  return { accessToken, phone };
}
