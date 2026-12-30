import type { ConsolerServerSignal } from "./index.js";
import type { SignalRateLimitResult } from "./rate-limit.js";

export interface SignalReceiverContext {
  readonly principal: string;
}
export interface SignalReceiverOptions {
  /** Must authenticate using server-controlled credentials/session state. */
  authenticate: (request: Request) => string | null | Promise<string | null>;
  /** The principal passed to consume() must be the authenticated server identity. */
  rateLimiter: { consume: (principal: string) => SignalRateLimitResult | Promise<SignalRateLimitResult> };
  /** Persist or process the validated signal without granting privileges. */
  onSignal: (
    signal: Readonly<ConsolerServerSignal>,
    context: SignalReceiverContext
  ) => void | Promise<void>;
  /** Maximum request body size in bytes. Defaults to 4096. */
  maxBodyBytes?: number;
  /** Optional host-defined request origin/CSRF policy. */
  authorizeOrigin?: (request: Request) => boolean | Promise<boolean>;
  /** Optional atomic, server-issued nonce consumption. */
  nonceStore?: { consume(principal: string, token: string): boolean | Promise<boolean> };
}

/** Create a Fetch API POST handler; authentication and CSRF/origin policy remain application-owned. */
export declare function createSignalReceiver(
  options: SignalReceiverOptions
): (request: Request) => Promise<Response>;
