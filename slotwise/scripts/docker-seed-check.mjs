import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
try {
  const tenants = await prisma.tenant.count();
  process.exitCode = tenants === 0 ? 0 : 1;
} finally {
  await prisma.$disconnect();
}
