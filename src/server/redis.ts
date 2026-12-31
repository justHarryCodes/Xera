import "server-only";
import Redis from "ioredis";
import { env } from "./env";

const globalForRedis = globalThis as unknown as { redis?: Redis };

/** Shared Redis client (reused across hot reloads in development). */
export function redis(): Redis {
  if (!globalForRedis.redis) {
    globalForRedis.redis = new Redis(env().REDIS_URL, { maxRetriesPerRequest: 3 });
  }
  return globalForRedis.redis;
}

/**
 * Read-through cache: returns the cached JSON value or computes, stores and returns it.
 * Use for lookups (states, trades, categories) and other rarely changing data.
 */
export async function cached<T>(key: string, ttlSeconds: number, compute: () => Promise<T>): Promise<T> {
  const hit = await redis().get(key);
  if (hit) return JSON.parse(hit) as T;
  const value = await compute();
  await redis().set(key, JSON.stringify(value), "EX", ttlSeconds);
  return value;
}

/**
 * Cache generations: a counter folded into cache keys. Bumping it retires every
 * cached entry of that kind at once, without having to find the (hashed) keys.
 */
export async function cacheGeneration(name: string): Promise<number> {
  return Number((await redis().get(`gen:${name}`)) ?? 0);
}

export async function bumpCacheGeneration(...names: string[]) {
  await Promise.all(names.map((n) => redis().incr(`gen:${n}`)));
}

/** Fixed-window rate limit. Returns false once `limit` hits happen within `windowSeconds`. */
export async function allow(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const k = `rl:${key}`;
  const [[, n]] = (await redis().multi().incr(k).expire(k, windowSeconds, "NX").exec()) as [[unknown, number]];
  return n <= limit;
}
