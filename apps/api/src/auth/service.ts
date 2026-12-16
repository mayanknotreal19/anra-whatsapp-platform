import argon2 from "argon2";
import { Role, type PrismaClient } from "@prisma/client";
import type { LoginInput, SignUpInput } from "@anra/shared";

export type SessionIdentity = { userId: string; workspaceId: string; role: Role; email: string; name: string; workspaceName: string };

export class AuthService {
  constructor(private readonly db: PrismaClient) {}

  async signUp(input: SignUpInput): Promise<SessionIdentity> {
    const passwordHash = await argon2.hash(input.password);
    const result = await this.db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { email: input.email.toLowerCase(), name: input.name, passwordHash } });
      const workspace = await tx.workspace.create({ data: { name: input.workspaceName } });
      const membership = await tx.membership.create({ data: { userId: user.id, workspaceId: workspace.id, role: Role.OWNER } });
      return { user, workspace, membership };
    });
    return { userId: result.user.id, workspaceId: result.workspace.id, role: result.membership.role, email: result.user.email, name: result.user.name, workspaceName: result.workspace.name };
  }

  async login(input: LoginInput): Promise<SessionIdentity | null> {
    const user = await this.db.user.findUnique({ where: { email: input.email.toLowerCase() }, include: { memberships: { include: { workspace: true }, orderBy: { createdAt: "asc" }, take: 1 } } });
    if (!user || !(await argon2.verify(user.passwordHash, input.password))) return null;
    const membership = user.memberships[0];
    if (!membership) return null;
    return { userId: user.id, workspaceId: membership.workspaceId, role: membership.role, email: user.email, name: user.name, workspaceName: membership.workspace.name };
  }
}
