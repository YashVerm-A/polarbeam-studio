import { existsSync } from "node:fs";

// Vitest does not populate process.env from .env. Load it before any module
// imports Prisma or reads integration mode flags.
if (!process.env.DATABASE_URL) {
  for (const file of [".env", ".env.local"]) {
    if (existsSync(file)) {
      process.loadEnvFile(file);
      break;
    }
  }
}

process.env.PAYMENTS_MODE = process.env.PAYMENTS_MODE ?? "mock";
process.env.WHATSAPP_MODE = process.env.WHATSAPP_MODE ?? "mock";
process.env.AI_PROVIDER = process.env.AI_PROVIDER ?? "mock";
