import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createNeutronSignalAdapter } from "../src/compat/neutron.js";
import { createConsoler } from "../src/index.js";
import { validateConsolerSignal } from "../src/server/index.js";
import { createSignalReceiver } from "../src/server/receiver.js";
import { createSignalRateLimiter } from "../src/server/rate-limit.js";
import { createNeutronSignalAdapter as publicAdapter } from "consoler/compat/neutron";

const mapping = { "integrity-mismatch": "client-integrity-check-failed" };

test("standalone client produces the same validated wire shape", () => {
  let signal;
  const client = createConsoler({ onSignal(value) { signal = value; } });
  client.reportSignal("client-integrity-check-failed", "CHECK_FAILED");
  assert.equal(validateConsolerSignal(signal).ok, true);
  client.dispose();
});

test("adapter requires explicit mapping and rejects ambiguous or unsafe signals", () => {
  assert.equal(publicAdapter, createNeutronSignalAdapter);
  assert.throws(() => createNeutronSignalAdapter(), TypeError);
  assert.throws(() => createNeutronSignalAdapter({ kindByType: { unknown: "client-runtime-error" } }), TypeError);
  const adapt = createNeutronSignalAdapter({ kindByType: mapping, now: () => 123 });
  const input = { version: 1, type: "integrity-mismatch", code: "CHECK_FAILED" };
  const result = adapt(input);
  assert.deepEqual(result, {
    ok: true, value: { version: 1, kind: "client-integrity-check-failed", occurredAt: 123, detailCode: "CHECK_FAILED" }
  });
  assert.equal(validateConsolerSignal(result.value).ok, true);
  for (const invalid of [
    null, { ...input, version: 2 }, { ...input, type: "state-mismatch" },
    { ...input, code: undefined }, { ...input, code: "secret=token" },
    { ...input, extra: "private" }, { ...input, [Symbol("extra")]: 1 },
    new Proxy({}, { getPrototypeOf() { throw Error("trap"); } })
  ]) assert.equal(adapt(invalid).ok, false);
  let invoked = false;
  assert.equal(adapt({ version: 1, get type() { invoked = true; return input.type; }, code: input.code }).ok, false);
  assert.equal(invoked, false);
  assert.equal(createNeutronSignalAdapter({ kindByType: mapping, now: () => -1 })(input).ok, false);
});

test("released Neutron signal crosses the adapter and authenticated receiver", {
  skip: !process.env.NEUTRON_PATH
}, async () => {
  const { createConsoler: createEmbedded } = await import(
    pathToFileURL(resolve(process.env.NEUTRON_PATH, "src/consoler.js")).href
  );
  const adapt = createNeutronSignalAdapter({ kindByType: mapping, now: () => 123 });
  let wire;
  const embedded = createEmbedded({ onSignal(signal) { wire = adapt(signal); } });
  assert.equal(embedded.reportSignal({ type: "integrity-mismatch", code: "CHECK_FAILED" }), true);
  assert.equal(wire.ok, true);
  embedded.dispose();
  const received = [];
  const handler = createSignalReceiver({
    authenticate: request => request.headers.get("x-test-auth") === "fixture" ? "server-session" : null,
    rateLimiter: createSignalRateLimiter({ limit: 1 }),
    onSignal: (signal, context) => received.push({ signal, context })
  });
  const request = authenticated => new Request("https://example.test/signals", {
    method: "POST",
    headers: { "content-type": "application/json", ...(authenticated ? { "x-test-auth": "fixture" } : {}) },
    body: JSON.stringify(wire.value)
  });
  assert.equal((await handler(request(false))).status, 401);
  assert.equal((await handler(request(true))).status, 202);
  assert.equal((await handler(request(true))).status, 429);
  assert.equal(received.length, 1);
  assert.equal(received[0].context.principal, "server-session");
  assert.deepEqual(received[0].signal, wire.value);
});
