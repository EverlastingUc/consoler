import { validateConsolerSignal } from "../server/index.js";

const TYPES = new Set(["state-mismatch", "integrity-mismatch", "unexpected-transition"]);
const KINDS = new Set(["client-integrity-check-failed", "client-runtime-error"]);
const CODE = /^[A-Z0-9_-]{1,32}$/;

/**
 * Adapt an embedded Neutron signal to the standalone v1 wire schema.
 * The host must explicitly choose the meaning of each supported type.
 * This conversion confers no trust or authorization.
 */
export function createNeutronSignalAdapter({ kindByType, now = Date.now } = {}) {
  if (!kindByType || typeof kindByType !== "object" || Array.isArray(kindByType) ||
      typeof now !== "function") throw new TypeError("Invalid adapter options.");
  const mapping = new Map();
  for (const key of Reflect.ownKeys(kindByType)) {
    const descriptor = Object.getOwnPropertyDescriptor(kindByType, key);
    if (typeof key !== "string" || !TYPES.has(key) || !descriptor ||
        !("value" in descriptor) || !KINDS.has(descriptor.value)) {
      throw new TypeError("Invalid signal type mapping.");
    }
    mapping.set(key, descriptor.value);
  }
  if (mapping.size === 0) throw new TypeError("At least one signal type mapping is required.");

  return function adaptNeutronSignal(input) {
    try {
      if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false };
      const proto = Object.getPrototypeOf(input);
      if (proto !== null && proto !== Object.prototype) return { ok: false };
      const fields = Object.getOwnPropertyDescriptors(input);
      if (Reflect.ownKeys(fields).some(key =>
        typeof key !== "string" || !["version", "type", "code"].includes(key) ||
        !("value" in fields[key]))) return { ok: false };
      const version = fields.version?.value;
      const type = fields.type?.value;
      const code = fields.code?.value;
      if (version !== 1 || !mapping.has(type) || typeof code !== "string" || !CODE.test(code)) {
        return { ok: false };
      }
      return validateConsolerSignal({
        version: 1, kind: mapping.get(type), occurredAt: now(), detailCode: code
      });
    } catch {
      return { ok: false };
    }
  };
}
