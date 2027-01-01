import { Redis } from "@upstash/redis";

declare global {
  var __vidyaSetuRedis: Redis | null | undefined;
  var __vidyaSetuRedisWarned: boolean | undefined;
}

export function getRedisClient(): Redis | null {
  if (globalThis.__vidyaSetuRedis !== undefined) {
    return globalThis.__vidyaSetuRedis;
  }

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    if (!globalThis.__vidyaSetuRedisWarned) {
      console.warn(
        "[VidyaSetu] Upstash Redis is not configured (missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN). Running without distributed cache."
      );
      globalThis.__vidyaSetuRedisWarned = true;
    }
    globalThis.__vidyaSetuRedis = null;
    return null;
  }

  const client = new Redis({
    url,
    token,
    signal: () => AbortSignal.timeout(450),
  });
  globalThis.__vidyaSetuRedis = client;
  return client;
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;
  try {
    const val = await client.get<T>(key);
    return val ?? null;
  } catch (err) {
    console.warn("[VidyaSetu] Redis GET failed:", err instanceof Error ? err.message : String(err));
    return null;
  }
}

export async function redisSetJson<T>(key: string, value: T, ttlSeconds = 3600): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    await client.set(key, value, { ex: ttlSeconds });
  } catch (err) {
    console.warn("[VidyaSetu] Redis SET failed:", err instanceof Error ? err.message : String(err));
  }
}
