# Neutron and Consoler security compatibility

Neutron v1.0.0 embeds a reporter with `{ version: 1, type, code? }`.
Standalone Consoler uses `{ version: 1, kind, occurredAt, detailCode, pageId? }`.
The formats have different meanings and cannot be passed interchangeably.

## Explicit adaptation

```js
import { createConsoler as createEmbedded } from "./neutron/src/consoler.js";
import { createNeutronSignalAdapter } from "consoler/compat/neutron";

const adapt = createNeutronSignalAdapter({
  kindByType: { "integrity-mismatch": "client-integrity-check-failed" }
});
const reporter = createEmbedded({
  onSignal(signal) {
    const result = adapt(signal);
    if (result.ok) {
      // Queue result.value for application-owned delivery if consent permits.
    }
  }
});
reporter.reportSignal({ type: "integrity-mismatch", code: "CHECK_FAILED" });
reporter.dispose();
```

The host must decide whether each mapping is semantically appropriate. Unmapped
types, missing or invalid codes, extra fields, accessors and invalid timestamps
are rejected. The timestamp is created by the adapter's clock and is untrusted.
The adapter adds no page identifier and performs no network requests.

## Server boundary

Use the standalone [receiver](SERVER-INTEGRATION.md) with independent
authentication, request-origin protection, rate limits and retention controls.
Never use an adapted signal to authorize, deny access or punish a user.
The compatibility tests exercise the released Neutron reporter, adapter and
standalone authenticated receiver together.
