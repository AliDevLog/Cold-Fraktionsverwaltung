interface RateLimitRecord {
  failures: number[];
  blockedUntil?: number;
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 5;

const globalForRateLimit = globalThis as unknown as {
  __loginRateLimitStore?: Map<string, RateLimitRecord>;
};

const store =
  globalForRateLimit.__loginRateLimitStore ?? new Map<string, RateLimitRecord>();

if (process.env.NODE_ENV !== "production") {
  globalForRateLimit.__loginRateLimitStore = store;
}

function pruneOldFailures(record: RateLimitRecord, now: number): void {
  record.failures = record.failures.filter((ts) => now - ts < WINDOW_MS);
  if (record.blockedUntil && now >= record.blockedUntil) {
    record.blockedUntil = undefined;
  }
}

export function checkLoginRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const record = store.get(ip);
  if (!record) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  pruneOldFailures(record, now);

  if (record.blockedUntil && now < record.blockedUntil) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((record.blockedUntil - now) / 1000),
    };
  }

  if (record.failures.length >= MAX_ATTEMPTS) {
    const oldest = record.failures[0];
    const retryAfterMs = Math.max(0, WINDOW_MS - (now - oldest));
    record.blockedUntil = now + retryAfterMs;
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const record = store.get(ip) ?? { failures: [] };
  pruneOldFailures(record, now);
  record.failures.push(now);
  if (record.failures.length >= MAX_ATTEMPTS) {
    record.blockedUntil = now + WINDOW_MS;
  }
  store.set(ip, record);
}

export function clearLoginFailures(ip: string): void {
  store.delete(ip);
}
