interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

declare global {
  var __vidyaSharedCache: Map<string, CacheEntry<unknown>> | undefined;
}

const cacheStore = (globalThis.__vidyaSharedCache ??= new Map<string, CacheEntry<unknown>>());

export function getOrSetCache<T>(key: string, ttlMs: number, compute: () => T): T {
  const now = Date.now();
  const hit = cacheStore.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  const value = compute();
  if (cacheStore.size > 500) {
    const firstKey = cacheStore.keys().next().value;
    if (firstKey) cacheStore.delete(firstKey);
  }
  cacheStore.set(key, { value, expiresAt: now + ttlMs });
  return value;
}
