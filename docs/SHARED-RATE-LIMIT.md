# Shared signal rate limiting

The Redis adapter uses one atomic Lua operation per authenticated principal.
A fixed window starts on the first accepted request. Rejections do not extend
the window. Redis supplies the clock and key expiry. Principal identifiers
are HMAC-SHA256 hashed with an application-owned secret.

```js
import { createRedisSignalRateLimiter } from "consoler/server/redis-rate-limit";
import { createSignalReceiver } from "consoler/server/receiver";

// redis is an already connected, application-managed node-redis client.
const rateLimiter = createRedisSignalRateLimiter({
  evaluate: (script, options) => redis.eval(script, options),
  keySecret: process.env.CONSOLER_RATE_LIMIT_KEY,
  prefix: "myapp:signals",
  limit: 30,
  windowMs: 60_000
});

const receiver = createSignalReceiver({
  authenticate: authenticateSession,
  rateLimiter,
  onSignal: saveValidatedTelemetry
});
```

Use the same secret, namespace, limit and window on every instance. Generate
a high-entropy secret of at least 32 bytes and keep it on the server. Rotating
it starts new windows. Configure Redis TLS, authentication, restricted ACLs,
connection timeouts, capacity and an appropriate eviction policy. Eviction,
failover or lost writes can reset counters. Choose a gateway or stronger
storage guarantees if strict enforcement across failures is required.

The receiver awaits the limiter and returns 503 when the store fails or
returns an invalid result. Denied requests return 429. The host must configure
a bounded Redis command timeout. The adapter does not establish connections
or implement retries. Authentication, CSRF/origin policy, retention and
authorization remain host responsibilities. Signals never authorize access.

Set REDIS_TEST_PORT to a local test Redis port to run the real concurrency
and expiry tests. CI supplies an isolated Redis service. The test client is
for local unauthenticated test instances only.
