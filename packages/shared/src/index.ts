import { z } from "zod";

export const roleSchema = z.enum(["OWNER", "ADMIN", "AGENT"]);
export type Role = z.infer<typeof roleSchema>;

export const signUpSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(12).max(128),
  name: z.string().trim().min(1).max(100),
  workspaceName: z.string().trim().min(2).max(100)
}).strict();
export type SignUpInput = z.infer<typeof signUpSchema>;

export const loginSchema = z.object({ email: z.string().email().max(320), password: z.string().min(1).max(128) }).strict();
export type LoginInput = z.infer<typeof loginSchema>;

export const apiUserSchema = z.object({ id: z.string().uuid(), email: z.string().email(), name: z.string(), workspaceId: z.string().uuid(), workspaceName: z.string(), role: roleSchema });
export type ApiUser = z.infer<typeof apiUserSchema>;
