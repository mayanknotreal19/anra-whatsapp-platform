import argon2 from "argon2";
import { PrismaClient, Role } from "@prisma/client";

if (process.env.NODE_ENV === "production") throw new Error("Demo seeding is disabled in production.");
const prisma = new PrismaClient();

async function main() {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password || password.length < 12) throw new Error("Set DEMO_EMAIL and a DEMO_PASSWORD of at least 12 characters before seeding.");
  const passwordHash = await argon2.hash(password);
  const user = await prisma.user.upsert({ where: { email }, update: { name: "Anra Demo", passwordHash }, create: { email, name: "Anra Demo", passwordHash } });
  let membership = await prisma.membership.findFirst({ where: { userId: user.id } });
  if (!membership) {
    const workspace = await prisma.workspace.create({ data: { name: "Anra Demo Workspace" } });
    membership = await prisma.membership.create({ data: { userId: user.id, workspaceId: workspace.id, role: Role.OWNER } });
  }
  await prisma.wallet.upsert({ where: { workspaceId: membership.workspaceId }, update: {}, create: { workspaceId: membership.workspaceId, balanceMinorUnits: 100000 } });
  console.log("Demo user is ready.");
}
main().finally(() => prisma.$disconnect());
