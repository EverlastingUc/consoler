export interface SignalNonceStore {
  issue(principal: string): string | null;
  consume(principal: string, token: string): boolean;
  clear(): void;
}
export declare function createSignalNonceStore(options?: {
  ttlMs?: number;
  maxOutstanding?: number;
  maxPerPrincipal?: number;
  now?: () => number;
}): SignalNonceStore;
