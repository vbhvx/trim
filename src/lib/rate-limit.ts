/**
 * Fixed-window rate limiter held in process memory. It protects a single instance (local, Docker, one
 * server). On a multi-instance or serverless deployment, swap `hit` for a shared store such as Redis.
 */
const windows = new Map<string, { count: number; resetAt: number }>();

export class RateLimitError extends Error {
  constructor(public retryAfterSeconds: number) {
    super("Too many attempts. Try again in a few minutes.");
  }
}

export function rateLimit(scope: string, key: string, limit: number, windowSeconds: number): void {
  const now = Date.now();
  const id = `${scope}:${key}`;
  let w = windows.get(id);
  if (!w || w.resetAt <= now) {
    w = { count: 0, resetAt: now + windowSeconds * 1000 };
    windows.set(id, w);
    if (windows.size > 5000) for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
  }
  w.count += 1;
  if (w.count > limit) throw new RateLimitError(Math.ceil((w.resetAt - now) / 1000));
}

export function resetRateLimits() {
  windows.clear();
}
