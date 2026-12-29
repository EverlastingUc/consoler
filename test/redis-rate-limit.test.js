import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import net from "node:net";
import { createRedisSignalRateLimiter } from "../src/server/redis-rate-limit.js";
import { createSignalReceiver } from "../src/server/receiver.js";

const keySecret = "test-only-key-".repeat(4);
const options = { keySecret, limit: 17, windowMs: 60000 };

test("validates configuration, principals and Redis replies", async () => {
  assert.throws(() => createRedisSignalRateLimiter({evaluate: () => {}}), TypeError);
  assert.throws(() => createRedisSignalRateLimiter({...options, evaluate: () => {}, windowMs: 0}), RangeError);
  let call;
  const limiter = createRedisSignalRateLimiter({...options, evaluate: async (script, args) => {
    call = {script, args}; return [1, 16, 123456];
  }});
  assert.deepEqual(await limiter.consume("private-principal"), {allowed: true, remaining: 16, resetAt: 123456});
  assert.match(call.args.keys[0], /^consoler:signals:[a-f0-9]{64}$/);
  assert.ok(!call.args.keys[0].includes("private-principal"));
  assert.deepEqual(call.args.arguments, ["17", "60000"]);
  assert.match(call.script, /redis.call\('TIME'\)/);
  await assert.rejects(limiter.consume(""), TypeError);
  for (const reply of [null, [], [2, 0, 1], [1, -1, 1], [0, 4, 1], [1, 0, "1"]]) {
    const invalid = createRedisSignalRateLimiter({...options, evaluate: async () => reply});
    await assert.rejects(invalid.consume("user"));
  }
});

test("receiver awaits async limiters and fails closed on store errors", async () => {
  let received = 0;
  const request = () => new Request("http://localhost/signals", {
    method: "POST", headers: {"content-type": "application/json"},
    body: JSON.stringify({version: 1, kind: "client-runtime-error", occurredAt: 1, detailCode: "test"})
  });
  const handler = rateLimiter => createSignalReceiver({
    authenticate: () => "user", rateLimiter, onSignal: () => { received++; }
  });
  const broken = createRedisSignalRateLimiter({...options, evaluate: async () => { throw new Error("offline"); }});
  assert.equal((await handler(broken)(request())).status, 503);
  const denied = createRedisSignalRateLimiter({...options, evaluate: async () => [0, 0, Date.now() + 5000]});
  assert.equal((await handler(denied)(request())).status, 429);
  const allowed = createRedisSignalRateLimiter({...options, evaluate: async () => [1, 16, Date.now() + 5000]});
  assert.equal((await handler(allowed)(request())).status, 202);
  assert.equal(received, 1);
});

// Minimal test-only RESP client for the integer-array EVAL response.
function evalRedis(script, {keys, arguments: args}) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({host: "127.0.0.1", port: Number(process.env.REDIS_TEST_PORT)});
    let data = "";
    const finish = (error, value) => {
      socket.destroy();
      if (error) reject(error); else resolve(value);
    };
    socket.setTimeout(5000, () => finish(new Error("Redis test timeout")));
    socket.on("error", reject);
    socket.on("connect", () => {
      const parts = ["EVAL", script, String(keys.length), ...keys, ...args];
      socket.write("*" + parts.length + "\r\n" + parts.map(p =>
        "$" + Buffer.byteLength(p) + "\r\n" + p + "\r\n").join(""));
    });
    socket.on("data", chunk => {
      data += chunk.toString("utf8");
      const lines = data.split("\r\n");
      if (lines[0].startsWith("-")) return finish(new Error(lines[0]));
      if (lines.length < 5) return;
      if (lines[0] !== "*3" || !lines.slice(1, 4).every(l => /^:\d+$/.test(l))) {
        return finish(new Error("Unexpected Redis reply"));
      }
      finish(null, lines.slice(1, 4).map(l => Number(l.slice(1))));
    });
    socket.on("end", () => { if (!data) reject(new Error("Redis closed connection")); });
  });
}

test("Redis atomically shares limits across concurrent instances", {
  skip: !process.env.REDIS_TEST_PORT
}, async () => {
  const shared = {...options, prefix: "test:" + randomBytes(12).toString("hex"), evaluate: evalRedis};
  const a = createRedisSignalRateLimiter(shared);
  const b = createRedisSignalRateLimiter(shared);
  const results = await Promise.all(Array.from({length: 100}, (_, i) => (i % 2 ? a : b).consume("same-user")));
  assert.equal(results.filter(r => r.allowed).length, 17);
  assert.equal((await b.consume("other-user")).allowed, true);
  assert.equal((await a.consume("same-user")).allowed, false);
});

test("Redis expires windows without extending them on rejection", {
  skip: !process.env.REDIS_TEST_PORT
}, async () => {
  const limiter = createRedisSignalRateLimiter({...options, limit: 1, windowMs: 200,
    prefix: "test:" + randomBytes(12).toString("hex"), evaluate: evalRedis});
  const first = await limiter.consume("user");
  const denied = await limiter.consume("user");
  assert.equal(first.allowed, true);
  assert.equal(denied.allowed, false);
  assert.ok(Math.abs(first.resetAt - denied.resetAt) <= 5);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal((await limiter.consume("user")).allowed, true);
});

test("receiver contains request-body stream failures", async () => {
  const handler = createSignalReceiver({
    authenticate: () => "user",
    rateLimiter: {consume: () => ({allowed: true, remaining: 1, resetAt: Date.now() + 1000})},
    onSignal: () => assert.fail("invalid body must not reach the callback")
  });
  const body = new ReadableStream({start(controller) { controller.error(new Error("read failed")); }});
  const request = new Request("http://localhost/signals", {
    method: "POST", headers: {"content-type": "application/json"}, body, duplex: "half"
  });
  assert.equal((await handler(request)).status, 400);
});
