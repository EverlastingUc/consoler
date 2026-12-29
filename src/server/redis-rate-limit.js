import { createHmac } from "node:crypto";

// One atomic operation on a single Redis key. Time and expiry use the Redis clock.
const CONSUME = `
local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local count = tonumber(redis.call('GET', KEYS[1]) or '0')
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('SET', KEYS[1], 1, 'PX', window)
  return {1, limit - 1, now + window}
end
if count >= limit then return {0, 0, now + ttl} end
count = redis.call('INCR', KEYS[1])
return {1, limit - count, now + ttl}
`;

/**
 * Create a shared fixed-window limiter using a node-redis compatible eval function.
 * The host owns Redis connection management, timeouts, TLS and availability.
 */
export function createRedisSignalRateLimiter({
  evaluate,
  keySecret,
  prefix = "consoler:signals",
  limit = 30,
  windowMs = 60_000
} = {}) {
  if (typeof evaluate !== "function") throw new TypeError("evaluate must be a function.");
  if (typeof keySecret !== "string" || Buffer.byteLength(keySecret, "utf8") < 32) {
    throw new TypeError("keySecret must contain at least 32 bytes.");
  }
  if (typeof prefix !== "string" || !/^[a-zA-Z0-9:_-]{1,64}$/.test(prefix)) {
    throw new TypeError("prefix must be a short Redis key namespace.");
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1_000_000) {
    throw new RangeError("limit must be an integer from 1 through 1000000.");
  }
  if (!Number.isSafeInteger(windowMs) || windowMs < 1 || windowMs > 86_400_000) {
    throw new RangeError("windowMs must be an integer from 1 through 86400000.");
  }

  return Object.freeze({
    async consume(principal) {
      if (typeof principal !== "string" || !principal.length || principal.length > 256) {
        throw new TypeError("principal must be a server-authenticated identifier.");
      }
      const digest = createHmac("sha256", keySecret).update(principal, "utf8").digest("hex");
      const result = await evaluate(CONSUME, {
        keys: [prefix + ":" + digest],
        arguments: [String(limit), String(windowMs)]
      });
      if (!Array.isArray(result) || result.length !== 3 ||
          (result[0] !== 0 && result[0] !== 1) ||
          !Number.isSafeInteger(result[1]) || result[1] < 0 || result[1] >= limit ||
          !Number.isSafeInteger(result[2]) || result[2] < 0 ||
          (result[0] === 0 && result[1] !== 0)) {
        throw new Error("Invalid Redis rate-limit response.");
      }
      return Object.freeze({ allowed: result[0] === 1, remaining: result[1], resetAt: result[2] });
    }
  });
}
