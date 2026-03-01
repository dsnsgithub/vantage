const globalForCache = globalThis as typeof globalThis & {
  __vantageCache?: Map<string, { data: unknown; expires: number }>;
};

if (!globalForCache.__vantageCache) {
  globalForCache.__vantageCache = new Map();
}

const store = globalForCache.__vantageCache;

const DEFAULT_TTL_MS = 30 * 60 * 1000;

export function getCached<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    store.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setCache<T>(key: string, data: T, ttlMs: number = DEFAULT_TTL_MS): void {
  store.set(key, { data, expires: Date.now() + ttlMs });
}

export function cacheKey(...parts: (string | number)[]): string {
  return parts.map((p) => (typeof p === "number" ? p.toFixed(4) : p)).join(":");
}
