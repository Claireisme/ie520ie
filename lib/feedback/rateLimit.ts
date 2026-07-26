type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const limitByClient = new Map<string, RateLimitEntry>();
const limit = {
  windowMs: 60 * 60 * 1000,
  max: 5
};

export function checkFeedbackRateLimit(clientId: string) {
  const now = Date.now();
  const existing = limitByClient.get(clientId);

  if (!existing || existing.resetAt <= now) {
    limitByClient.set(clientId, {
      count: 1,
      resetAt: now + limit.windowMs
    });

    return {
      ok: true,
      remaining: limit.max - 1
    };
  }

  if (existing.count >= limit.max) {
    return {
      ok: false,
      remaining: 0,
      resetAt: existing.resetAt
    };
  }

  existing.count += 1;

  return {
    ok: true,
    remaining: limit.max - existing.count
  };
}
