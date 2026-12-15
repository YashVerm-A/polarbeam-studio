/**
 * List recent setup requests for lead recovery when email notification fails.
 *
 *   pnpm leads:list               # 50 most recent
 *   pnpm leads:list -- --limit 100
 *   pnpm leads:list -- --json
 */
import { PrismaClient } from "@prisma/client";

try {
  process.loadEnvFile(".env");
} catch {
  // Env is already provided by the shell, Docker, or the hosting platform.
}

const prisma = new PrismaClient();

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

const limitRaw = Number(arg("limit") ?? 50);
const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 500) : 50;
const asJson = process.argv.includes("--json");

async function main() {
  try {
    const leads = await prisma.lead.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    if (asJson) {
      console.log(JSON.stringify(leads, null, 2));
    } else if (leads.length === 0) {
      console.log("No setup requests yet.");
    } else {
      console.log(`${leads.length} setup request${leads.length === 1 ? "" : "s"} (newest first)\n`);
      for (const lead of leads) {
        const when = lead.createdAt.toISOString().replace("T", " ").slice(0, 16);
        console.log(`${when}  ${lead.status.padEnd(6)}  ${lead.businessName} — ${lead.name}`);
        console.log(
          `  phone: ${lead.phone}${lead.email ? ` · email: ${lead.email}` : ""}${lead.city ? ` · city: ${lead.city}` : ""}`,
        );
        console.log(
          `  plan: ${lead.plan ?? "not selected"} · type: ${lead.businessType ?? "not given"} · locations: ${lead.locations} · email notified: ${lead.notifiedAt ? lead.notifiedAt.toISOString().slice(0, 16).replace("T", " ") : "no"}`,
        );
        if (lead.message) console.log(`  message: ${lead.message}`);
        console.log(`  id: ${lead.id}`);
        console.log("");
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Could not list leads:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
