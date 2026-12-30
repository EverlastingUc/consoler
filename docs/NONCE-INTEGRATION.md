# Optional signal receiver replay protection

A server can issue a short-lived random one-time token for an authenticated
principal. Pass the token in the X-Consoler-Nonce request header. The receiver
checks the supplied origin policy, authenticated principal, rate limit and
signal schema before consuming the token. Consumption is atomic within the
store. An unsuccessful persistence callback consumes the token as well, so
retrying a failed request needs a new token.

```js
import { createSignalNonceStore } from "consoler/server/nonce";
import { createSignalReceiver } from "consoler/server/receiver";
import { createSignalRateLimiter } from "consoler/server/rate-limit";

const nonces = createSignalNonceStore();
const receiveSignal = createSignalReceiver({
  authenticate: getAuthenticatedUserId,
  rateLimiter: createSignalRateLimiter(),
  authorizeOrigin: request =>
    request.headers.get("origin") === "https://your-app.example",
  nonceStore: nonces,
  onSignal: saveSignal
});

// Within a separate authenticated, rate-limited issuance route:
const token = nonces.issue(authenticatedPrincipal);
```

The host supplies the authentication and persistence functions, origin policy,
issuance endpoint and CSRF protection for that endpoint. Treat tokens as
sensitive and avoid logging them. The default store expires tokens after 60
seconds, allows up to 10 outstanding tokens per principal and 10,000 globally,
and returns null when capacity is reached.

The bundled nonce store is single-process. A multi-instance service must use a
shared implementation of consume(principal, token) with atomic consumption
and expiry. The receiver accepts a synchronous or asynchronous implementation.
A nonce store outage returns 503. Invalid, expired or consumed tokens return
409. An origin denial returns 403. Without these opt-in options the existing
receiver contract is unchanged. A nonce prevents reuse of an issued token;
client telemetry remains untrusted.
