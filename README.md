# Consoler

**Consoler** is an application-security toolkit and a small, explicit source-to-source translation toolchain.

It has two separate parts:

1. **Defensive security toolkit** — helps application developers apply safer client/server boundaries, validate untrusted input, and report optional integrity signals without pretending that browser-side checks are unbreakable.
2. **Translator** — translates a deliberately limited, documented JavaScript-like source language into a selected target language. The default target is **Electa** (extension .el). Translation produces source code; it does not execute generated code.

These parts share the Consoler project but do not share security responsibilities. The translator is not a security boundary, and the security toolkit does not depend on the translator.

## Status

Version 1.2 adds Python and Node.js JavaScript targets, a bounded static source mode with variables, functions, conditions and loops, and optional one-time nonce and request-origin validation. The existing literal output parser remains supported. Generated Electa programs are checked against the Neutron reference runtime in CI. See ROADMAP.md and the [static source specification](docs/STATIC-SOURCE.md).

## Configuration

The repository includes a starter .consoler.console configuration:

```json
{
  "version": 1,
  "translation": {
    "source": "consoler-js",
    "target": "electa"
  }
}
```

The default target is Electa. Configuration version 1 supports source modes `consoler-js` and `consoler-js-static`. Unknown keys and unsupported targets are rejected.

The supported target identifiers are `electa`, `c`, `cpp`, `rust`, `python`, and `javascript`. See [translation targets](docs/TARGETS.md) for output extensions and semantics.

## CLI

After installing the package (or from this repository), translate a supported source file:

```sh
consoler translate hello.js
```

This reads `.consoler.console` from the current working directory and writes `hello.el`, `hello.c`, `hello.cpp`, `hello.rs`, `hello.py`, or `hello.translated.js` beside the input according to the target. Use `--config path` to select another config and `--out path` to choose the output path. Existing output is never overwritten unless `--force` is supplied.

```sh
consoler translate hello.js --config ./project.console --out ./build/hello.el
```

The CLI reports errors with a non-zero exit code. It only writes generated source; it does not invoke Electa or execute the output.

## Translation example

Input:

```js
console.log("Hii");
```

A C++ target can emit equivalent source using a byte array and standard output. A conceptual example is:

```cpp
#include <iostream>

int main() {
    std::cout << "Hii" << std::endl;
    return 0;
}
```

The legacy parser accepts the literal output grammar in docs/TRANSLATOR-SPEC.md. The opt-in static source mode resolves bounded deterministic programs into an output program. It does not preserve the original control flow in the emitted source and cannot translate arbitrary JavaScript, runtime input, imports, objects, or host APIs. The Electa backend emits encoded .el source from the parsed program; it does not execute it. Unsupported syntax produces a diagnostic rather than guessed output. C++ is available using `"target": "cpp"`.

Consoler will **not** intercept or replace the browser's native DevTools console. Use its own CLI/API workflow to translate source files.

## Static source example

Select `"source": "consoler-js-static"` in the configuration and choose any supported target.

```js
function double(n) { return n * 2; }
let total = 0;
for (let i = 1; i <= 3; i++) {
  total = total + double(i);
}
if (total === 12) {
  console.log("Total: " + total);
}
```

The output is equivalent to printing `Total: 12` followed by LF. See [static source mode](docs/STATIC-SOURCE.md) for supported syntax, limits and semantics.

## Security principles

- Browser code and browser-visible state are controlled by the user and must be treated as untrusted.
- Authorization, validation, rate limits, replay protection, and sensitive operations belong on the server.
- Optional client-side integrity/tamper signals are telemetry hints, not proof and not authorization decisions.
- No disabling DevTools, keyboard shortcuts, browser controls, or accessibility features.
- No keystroke, password, token, or page-content surveillance.
- No stealth, persistence, anti-analysis evasion, data destruction, denial-of-service behavior, or automatic execution of generated code.
- Security features must be opt-in, documented, privacy-conscious, and removable.

Read SECURITY.md, docs/THREAT-MODEL.md, and docs/API-DESIGN.md before integrating security features. The initial source grammar and Electa encoding design are in docs/TRANSLATOR-SPEC.md.

## Server signal receiver

A framework-neutral Fetch API handler is available from `consoler/server/receiver`. The host application must provide authentication middleware, a rate limiter, and a signal persistence callback:

```js
import { createSignalReceiver } from "consoler/server/receiver";
import { createSignalRateLimiter } from "consoler/server/rate-limit";

const receiveSignal = createSignalReceiver({
  authenticate: async (request) => {
    // Verify the application's session/token using server-owned logic.
    return await getAuthenticatedUserId(request);
  },
  rateLimiter: createSignalRateLimiter({ limit: 30, windowMs: 60_000 }),
  onSignal: async (signal, { principal }) => {
    await saveSecurityTelemetry({ signal, principal });
  },
  maxBodyBytes: 4096
});

// Mount receiveSignal on a POST route in the host framework.
```

The receiver enforces POST, JSON content type, bounded body size, schema validation, authenticated-principal rate limiting, and generic failure responses. Optional origin checks and atomic nonce consumption can be enabled in the receiver. See [nonce integration](docs/NONCE-INTEGRATION.md). The host owns authentication, the concrete origin/CSRF policy, nonce issuance, durable storage, retention, and distributed rate limiting. The in-memory limiter is single-process only. For a shared Redis deployment, see [shared rate limiting](docs/SHARED-RATE-LIMIT.md).

## Defensive client API (implemented baseline)

```js
import { createConsoler } from "consoler";

const consoler = createConsoler({
  onSignal(signal) {
    // The application chooses its own transport and server endpoint.
    // Treat this client-originated payload as untrusted telemetry.
    console.info("Consoler signal received", signal.kind, signal.detailCode);
  }
});

consoler.reportSignal("client-runtime-error", "editor.initialization-failed", "editor-page");

// When the integration is no longer needed:
consoler.dispose();
```

The callback above is illustrative. Consoler itself does not send the signal anywhere. Do not send secrets, personal data, full URLs, request bodies, or user-entered text in signal fields. See docs/API-DESIGN.md for validation rules.

## Development

Requirements: Node.js 20 or newer.

```sh
npm test
```

There are no runtime dependencies. The minimal client API has Node.js tests under test/. Run them locally with `npm test`. The test suite includes unit tests, CLI filesystem-safety tests, authenticated HTTP receiver tests, and reference-runtime conformance tests in CI.

## Non-goal

No client-side library can make hacking impossible. Consoler aims to make secure application design easier and to provide honest, limited signals—not to replace server-side security controls.

## Neutron compatibility

Consoler 1.1 adds an opt-in adapter for Neutron v1.0.0's embedded signal format. See [Neutron compatibility](docs/NEUTRON-COMPATIBILITY.md) for explicit mapping and server trust boundaries. The CI matrix checks the pinned Neutron release on Linux and Windows.
