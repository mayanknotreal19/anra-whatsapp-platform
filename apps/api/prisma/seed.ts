import argon2 from "argon2";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.DEMO_EMAIL ?? "demo@anra.example";
  const password = process.env.DEMO_PASSWORD ?? "DemoPass123!";
  const passwordHash = await argon2.hash(password);
  const user = await prisma.user.upsert({ where: { email }, update: { name: "Anra Demo", passwordHash }, create: { email, name: "Anra Demo", passwordHash } });
  let membership = await prisma.membership.findFirst({ where: { userId: user.id } });
  if (!membership) {
    const workspace = await prisma.workspace.create({ data: { name: "Anra Demo Workspace" } });
    membership = await prisma.membership.create({ data: { userId: user.id, workspaceId: workspace.id, role: Role.OWNER } });
  }
  await prisma.wallet.upsert({ where: { workspaceId: membership.workspaceId }, update: {}, create: { workspaceId: membership.workspaceId, balanceMinorUnits: 100000 } });
  await prisma.handoffSetting.upsert({ where: { workspaceId: membership.workspaceId }, update: {}, create: { workspaceId: membership.workspaceId, alertWhatsappNumber: "+919217178159" } });
  console.log(`Demo user ready: ${email}`);
}
main().finally(() => prisma.$disconnect());
