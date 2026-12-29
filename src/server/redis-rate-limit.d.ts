import type { SignalRateLimitResult } from "./rate-limit.js";

export interface AsyncSignalRateLimiter {
  consume(authenticatedPrincipal: string): Promise<SignalRateLimitResult>;
}
export interface RedisSignalRateLimiterOptions {
  evaluate: (script: string, options: { keys: string[]; arguments: string[] }) => Promise<unknown>;
  keySecret: string;
  prefix?: string;
  limit?: number;
  windowMs?: number;
}
export declare function createRedisSignalRateLimiter(
  options: RedisSignalRateLimiterOptions
): AsyncSignalRateLimiter;
