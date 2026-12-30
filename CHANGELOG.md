# Changelog

## [Unreleased]

## [1.2.0] - 2026-12-30

- Add bounded static source mode for deterministic variables, expressions, functions, conditions and loops.
- Add Python 3 and Node.js JavaScript output targets.
- Add optional origin policy and bounded one-time nonce store for signal replay resistance.
- Protect CLI input and configuration paths, use bounded strict UTF-8 reads and stage forced output replacement.
- Add static source, native output and receiver regression tests. Existing literal source mode remains compatible.

## [1.1.0] - 2026-12-30

### Added
- Explicit, opt-in Neutron signal adapter with application-owned type mappings.
- End-to-end security contract and native translation CLI conformance tests.

### Compatibility
- Existing v1 signal and translation APIs remain unchanged.
- Adapted signals remain untrusted and require independent server authentication.

## [1.0.0] - 2026-12-30

### Added
- Optional atomic Redis-backed signal rate limiter and async receiver support.
- Redis concurrency and expiry tests, and cross-target output comparisons.
- Implement C, C++, and Rust output backends with CLI routing and byte-oriented output.
- Add native backend tests and adversarial parser tests.
- Track source locations incrementally in the parser.

## [0.1.0]

### Added
- Explicit client signal reporting and server-side validation with a bounded single-process rate limiter.
- Translation-only CLI and strict v1 configuration loader.
- Output-only `consoler-js` parser and Electa backend.
- Reference-runtime conformance tests and integration documentation.

### Limitations
- Native compiler conformance requires the corresponding toolchains.
- Redis deployment requires host-managed credentials, timeouts and capacity planning.
- Client signals are untrusted and cannot authorize access.
