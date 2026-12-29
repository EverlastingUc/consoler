# Changelog

## [Unreleased]

### Added
- Document planned C, C++, and Rust target identifiers and their acceptance criteria.

## [0.1.0]

### Added
- Explicit client signal reporting and server-side validation with a bounded single-process rate limiter.
- Translation-only CLI and strict v1 configuration loader.
- Output-only `consoler-js` parser and Electa backend.
- Reference-runtime conformance tests and integration documentation.

### Limitations
- C, C++, and Rust backends remain planned.
- Shared-store rate limiting and release hardening remain pending.
- Client signals are untrusted and cannot authorize access.
