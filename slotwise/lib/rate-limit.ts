type Bucket = { hits: number[]; };

const buckets = new Map<string, Bucket>();

export type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
};

/**
 * In-process sliding-window limiter. Good enough for a single container demo
 * and small deployments. Move to Redis/Upstash when you run more than one
 * instance.
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((timestamp) => now - timestamp < windowMs);

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    buckets.set(key, bucket);
    return {
      success: false,
      limit,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);

  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) {
      if (value.hits.length === 0) buckets.delete(bucketKey);
    }
  }

  return {
    success: true,
    limit,
    remaining: limit - bucket.hits.length,
    resetAt: now + windowMs,
  };
}

export function resetRateLimits() {
  buckets.clear();
}

export function rateLimitResponse(result: RateLimitResult) {
  const seconds = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
  return Response.json(
    { error: "Too many requests. Please wait a moment and try again." },
    {
      status: 429,
      headers: {
        "Retry-After": String(seconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
      },
    },
  );
}
