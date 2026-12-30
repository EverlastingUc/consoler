import { randomBytes } from "node:crypto";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
function checkPrincipal(principal) {
  if (typeof principal !== "string" || principal.length < 1 || principal.length > 256) {
    throw new TypeError("Expected a server-authenticated principal.");
  }
}

/** Bounded, single-process store for server-issued one-time signal nonces. */
export function createSignalNonceStore({ ttlMs = 60_000, maxOutstanding = 10_000, maxPerPrincipal = 10, now = Date.now } = {}) {
  for (const [name, value] of Object.entries({ttlMs,maxOutstanding,maxPerPrincipal})) {
    if (!Number.isSafeInteger(value) || value < 1) throw new TypeError(name + " must be a positive safe integer.");
  }
  if (typeof now !== "function") throw new TypeError("now must be a function.");
  const entries = new Map(), counts = new Map();
  function time() {
    const value = now();
    if (!Number.isSafeInteger(value) || value < 0 || value > Number.MAX_SAFE_INTEGER - ttlMs) {
      throw new TypeError("Invalid clock.");
    }
    return value;
  }
  function remove(token, entry) {
    entries.delete(token);
    const count = counts.get(entry.principal) - 1;
    if (count === 0) counts.delete(entry.principal); else counts.set(entry.principal, count);
  }
  return Object.freeze({
    issue(principal) {
      checkPrincipal(principal);
      const current = time();
      for (const [token, entry] of entries) if (current >= entry.expires) remove(token,entry);
      if (entries.size >= maxOutstanding || (counts.get(principal) ?? 0) >= maxPerPrincipal) return null;
      let token;
      do { token = randomBytes(32).toString("base64url"); } while (entries.has(token));
      entries.set(token,{principal,expires:current+ttlMs});
      counts.set(principal,(counts.get(principal) ?? 0)+1);
      return token;
    },
    consume(principal, token) {
      checkPrincipal(principal);
      if (typeof token !== "string" || !TOKEN.test(token)) return false;
      const entry=entries.get(token);
      if (!entry) return false;
      if (time() >= entry.expires) { remove(token,entry); return false; }
      if (entry.principal !== principal) return false;
      remove(token,entry);
      return true;
    },
    clear() { entries.clear(); counts.clear(); }
  });
}
