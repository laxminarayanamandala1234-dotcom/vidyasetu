import crypto from "node:crypto";
import { getRedisClient } from "./redis";

const RATE_LIMIT_SCRIPT = `
  local count = redis.call("INCR", KEYS[1])
  if count == 1 then
    redis.call("PEXPIRE", KEYS[1], ARGV[1])
  end
  return { count, redis.call("PTTL", KEYS[1]) }
`;

interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

async function consumeRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ available: boolean; decision: RateLimitDecision }> {
  const redis = getRedisClient();
  if (!redis) {
    return { available: false, decision: { allowed: true, remaining: maxRequests, retryAfterSeconds: 0 } };
  }

  const redisKey = `ratelimit:v1:${crypto.createHash("sha256").update(key).digest("hex")}`;
  try {
    const result: unknown = await redis.eval(RATE_LIMIT_SCRIPT, [redisKey], [String(windowMs)]);
    if (!Array.isArray(result) || typeof result[0] !== "number") {
      throw new Error("Invalid Redis rate-limit response.");
    }
    const count = result[0];
    const ttl = typeof result[1] === "number" ? result[1] : windowMs;
    return count > maxRequests
      ? { available: true, decision: { allowed: false, remaining: 0, retryAfterSeconds: Math.max(1, Math.ceil(ttl / 1000)) } }
      : { available: true, decision: { allowed: true, remaining: Math.max(0, maxRequests - count), retryAfterSeconds: 0 } };
  } catch {
    console.warn("[VidyaSetu] Redis rate limiting unavailable.");
    return { available: false, decision: { allowed: true, remaining: maxRequests, retryAfterSeconds: 0 } };
  }
}

export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<RateLimitDecision> {
  return (await consumeRateLimit(key, maxRequests, windowMs)).decision;
}

export async function checkRateLimitStrict(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<
  | { available: true; allowed: boolean; remaining: number; retryAfterSeconds: number }
  | { available: false; allowed: false; remaining: 0; retryAfterSeconds: number }
> {
  const { available, decision } = await consumeRateLimit(key, maxRequests, windowMs);
  if (!available) {
    return { available: false, allowed: false, remaining: 0, retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }
  return {
    available: true,
    ...decision,
  };
}
