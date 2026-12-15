/**
 * Create a new SlotWise tenant and its owner login.
 *
 *   pnpm tenant:create -- \
 *     --name "Indiranagar Skin Clinic" \
 *     --slug indiranagar-skin \
 *     --email owner@indiranagarskin.in \
 *     --phone +919812345678 \
 *     --city Bengaluru \
 *     --password "choose-a-strong-password"
 *
 * Omit --password and the script generates one. The new tenant starts with no
 * services or staff; add those in Settings, Services and Team after signing in.
 */
import { hash } from "bcryptjs";
import { randomBytes } from "node:crypto";
import { loadEnvFile } from "node:process";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

try {
  loadEnvFile(".env");
} catch {
  // Env is already provided by the shell or Docker.
}

const prisma = new PrismaClient();

function flag(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens."),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().min(8).max(20),
  city: z.string().trim().max(80).optional(),
  password: z.string().min(8).max(200).optional(),
  timezone: z.string().trim().default("Asia/Kolkata"),
});

const parsed = schema.safeParse({
  name: flag("name"),
  slug: flag("slug"),
  email: flag("email"),
  phone: flag("phone"),
  city: flag("city"),
  password: flag("password"),
  timezone: flag("timezone") ?? "Asia/Kolkata",
});

if (!parsed.success) {
  console.error("Cannot create tenant:\n");
  for (const issue of parsed.error.issues) {
    console.error(`  --${issue.path.join(".")}: ${issue.message}`);
  }
  console.error(
    "\nUsage: pnpm tenant:create -- --name \"Business\" --slug my-business --email owner@example.com --phone +919812345678 [--city Bengaluru] [--password secret123]",
  );
  process.exit(1);
}

const input = parsed.data;
const password = input.password ?? randomBytes(9).toString("base64url");

async function main() {
  try {
    const existing = await prisma.tenant.findUnique({ where: { slug: input.slug } });
    if (existing) {
      console.error(`Slug "${input.slug}" is already taken.`);
      process.exit(1);
    }

    const tenant = await prisma.$transaction(async (tx) => {
      const created = await tx.tenant.create({
        data: {
          slug: input.slug,
          name: input.name,
          tagline: "Book your appointment online.",
          description: `${input.name} accepts appointments online with instant confirmation and WhatsApp reminders.`,
          phone: input.phone,
          email: input.email,
          city: input.city ?? null,
          timezone: input.timezone,
          depositPercent: 0,
          cancellationWindowHours: 24,
        },
      });

      await tx.user.create({
        data: {
          tenantId: created.id,
          email: input.email,
          name: `${input.name} owner`,
          passwordHash: await hash(password, 12),
          role: "OWNER",
        },
      });

      return created;
    });

    const appUrl = (process.env.APP_URL ?? "http://localhost:3100").replace(/\/+$/, "");
    console.log(`
Created ${tenant.name}

  Booking page   ${appUrl}/b/${tenant.slug}
  Owner login    ${appUrl}/login
  Email          ${input.email}
  Password       ${password}

Next:
  1. Sign in and open Settings to set your address, policy and deposit.
  2. Add services and pricing under Services.
  3. Add staff and weekly hours under Team & hours.
  4. Share the booking page.
`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Could not create tenant:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
