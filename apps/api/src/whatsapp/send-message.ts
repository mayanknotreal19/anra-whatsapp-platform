import { z } from "zod";
import { decryptSecret } from "./crypto.js";
import type { AppConfig } from "../config.js";

type Account = { phoneNumberId: string; encryptedAccessToken: string; tokenIv: string; tokenAuthTag: string };
export class SendError extends Error {
  constructor(public readonly uncertain: boolean) { super(uncertain ? "Delivery could not be confirmed. Check with the recipient before trying again." : "Meta rejected this message. Check the account, permissions and recipient before trying again."); }
}

// Never log the bearer token, recipient, response body or network error.
export async function sendTextToMeta(config: AppConfig, account: Account, to: string, body: string): Promise<string> {
  const token = decryptSecret({ ciphertext: account.encryptedAccessToken, iv: account.tokenIv, authTag: account.tokenAuthTag }, config.TOKEN_ENCRYPTION_KEY);
  let response: Response;
  try {
    response = await fetch(`https://graph.facebook.com/${config.META_GRAPH_API_VERSION}/${account.phoneNumberId}/messages`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: to.replace(/^\+/, ""), type: "text", text: { preview_url: false, body } }),
    });
  } catch { throw new SendError(true); }
  if (!response.ok) throw new SendError(response.status >= 500);
  try {
    const result = z.object({ messages: z.array(z.object({ id: z.string().min(1).max(256) })).min(1) }).parse(await response.json());
    return result.messages[0].id;
  } catch { throw new SendError(true); }
}
