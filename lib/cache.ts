interface CacheEntry<T> {
  data: T;
  expires: number;
}

const store = new Map<string, CacheEntry<unknown>>();

const DEFAULT_TTL_MS = 10 * 60 * 1000;

export function cacheGet<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) {
    return null;
  }

  if (Date.now() > entry.expires) {
    store.delete(key);
    return null;
  }

  return entry.data as T;
}

export function cacheSet<T>(key: string, data: T, ttlMs = DEFAULT_TTL_MS): void {
  store.set(key, {
    data,
    expires: Date.now() + ttlMs,
  });
}

export function cacheKey(prefix: string, ...args: Array<string | number>): string {
  return `${prefix}:${args.join(",")}`;
}

export function roundCoordinate(value: number): number {
  return Number(value.toFixed(4));
}
