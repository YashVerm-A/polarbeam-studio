import { prisma } from "@/lib/db";

// Fixed key for pg_try_advisory_lock. One cron worker at a time per database.
const CRON_LOCK_KEY = 918273645;

export type CronLockResult<T> = { acquired: true; result: T } | { acquired: false };

/**
 * Runs `work` while holding a Postgres advisory lock. Prisma interactive
 * transactions pin one connection, so acquire/release happen on the same
 * session even though `work` uses the regular client.
 */
export async function withCronLock<T>(work: () => Promise<T>): Promise<CronLockResult<T>> {
  return prisma.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_lock(${CRON_LOCK_KEY}) AS locked`;
      if (!rows[0]?.locked) return { acquired: false } as const;

      try {
        return { acquired: true, result: await work() } as const;
      } finally {
        await tx.$queryRaw`SELECT pg_advisory_unlock(${CRON_LOCK_KEY})`;
      }
    },
    { maxWait: 10_000, timeout: 180_000 },
  );
}
