import { z } from "zod";

export const toolCallSchema = z.discriminatedUnion("name", [
  z.object({ name: z.literal("save_lead"), arguments: z.object({ name: z.string().trim().min(1).max(100), phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/), need: z.string().trim().min(1).max(1000) }).strict() }).strict(),
  z.object({ name: z.literal("tag_contact"), arguments: z.object({ tag: z.string().trim().min(1).max(50) }).strict() }).strict(),
  z.object({ name: z.literal("request_human_handoff"), arguments: z.object({ reason: z.string().trim().min(1).max(500) }).strict() }).strict()
]);
export type ToolCall = z.infer<typeof toolCallSchema>;
export const toolDefinitions = [
  { name: "save_lead", description: "Save a qualified lead after the customer supplies their details.", parameters: { type: "object", properties: { name: { type: "string" }, phone: { type: "string" }, need: { type: "string" } }, required: ["name", "phone", "need"] } },
  { name: "tag_contact", description: "Add a relevant tag to the active contact.", parameters: { type: "object", properties: { tag: { type: "string" } }, required: ["tag"] } },
  { name: "request_human_handoff", description: "Use when the customer requests a person or knowledge cannot answer safely.", parameters: { type: "object", properties: { reason: { type: "string" } }, required: ["reason"] } }
];
