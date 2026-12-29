# Changelog

## [Unreleased]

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
- Shared-store rate limiting and release hardening remain pending.
- Client signals are untrusted and cannot authorize access.
