# Consoler Roadmap

The roadmap is incremental. A phase is complete only after its acceptance criteria are met and its tests (where applicable) pass.

## Phase 0 — Repository foundation
- [x] Establish project scope and separate translator/security responsibilities.
- [x] Document security boundaries and limitations.
- [x] Add versioned starter configuration with Electa as the default target.
- [x] Establish a dependency-free Node.js project scaffold.
- [x] Review the initial documentation against the implementation brief.

## Phase 1 — Threat model and API design
- [x] Draft the initial threat model in docs/THREAT-MODEL.md.
- [x] Propose a minimal typed API in docs/API-DESIGN.md.
- [x] Review assets, trust boundaries, abuse cases, and privacy requirements in docs/THREAT-MODEL.md.
- [x] Specify the typed security API in src/index.d.ts and docs/API-DESIGN.md.
- [x] Define explicit opt-in reporting and safe defaults in docs/API-DESIGN.md.
- [x] Define server-side verification examples and event schema in docs/SERVER-INTEGRATION.md.
- [x] Review the implemented API contract against the threat model.

## Phase 2 — Security toolkit foundation
- [x] Implement the minimal explicit client signal API in src/index.js.
- [x] Keep client signals explicitly untrusted and caller-triggered.
- [x] Avoid browser API dependencies; the core API does not require optional browser APIs.
- [x] Add unit tests for normal reporting, missing callback, invalid input, callback failure, and disposal.
- [x] Add server-side receiver examples and integration tests in Phase 3.

## Phase 3 — Server-side examples
- [x] Provide server-side signal validation and authorization integration examples.
- [x] Demonstrate bounded per-session rate limiting (single-process reference only).
- [x] Document replay limitations and server-issued one-time nonce requirements.
- [x] Document what must never be placed in browser code.
- [x] Add executable framework-neutral Fetch API receiver tests.
- [x] Add the Redis shared-store adapter, integration tests and deployment guidance.

## Phase 4 — Translator specification and parser
- [x] Define the initial source grammar and Electa output strategy in docs/TRANSLATOR-SPEC.md.
- [x] Define the supported JavaScript-like grammar and semantics.
- [x] Build a bounded parser and a small, typed intermediate representation.
- [x] Reject unsupported syntax with stable diagnostics and source locations.
- [x] Keep parsing deterministic; no eval or execution of input.
- [x] Run parser tests in CI and add adversarial/fuzz-style parser cases.

## Phase 5 — Electa backend
- [x] Implement the Electa output backend as the default target for the initial output-only grammar.
- [x] Encode source symbols using the normative Electa alphabet and stateful key update.
- [x] Add byte-level output conformance tests for strings and output statements.
- [x] Keep generated output separate from execution.
- [x] Cross-check generated fixtures against the pinned Neutron reference runtime in CI.

## Phase 6 — Additional translation backends
- [x] Implement C output.
- [x] Implement C++ output.
- [x] Implement Rust output.
- [x] Add backend-specific tests and document byte semantics in docs/TARGETS.md.
- [x] Verify native compiler and reference-runtime tests in CI run 53.

## Phase 7 — CLI and configuration
- [x] Parse and validate .consoler.console with strict version, key, source, and target checks.
- [x] Add explicit config selection and output-file handling to the translation CLI.
- [x] Add concise diagnostics and non-zero exit codes on errors.
- [x] Keep translation output-only; the CLI never executes generated programs.

## Phase 8 — Hardening and release
- [x] Run the full test suite and security-focused tests in CI run 53.
- [x] Review npm dependency inventory and CI dependencies in docs/DEPENDENCY-REVIEW.md.
- [x] Review privacy, accessibility, and failure behavior in docs/RELEASE-REVIEW.md.
- [x] Prepare limitations, examples, changelog and release notes for v1.0.0.

## Documentation review notes

- Target identifiers and acceptance criteria are recorded in [TARGETS.md](docs/TARGETS.md).
- The [dependency inventory](docs/DEPENDENCY-REVIEW.md) records the current manifest and CI dependencies. The dependency inventory was reviewed for the release candidate.
- The [changelog](CHANGELOG.md) records the baseline and current limitations. Deployment-specific review remains open.

## Implementation review notes

- The current threat model and API contract were reviewed against the implemented client and receiver. Deployment-specific review remains open.
- Native compiler, Redis and reference-runtime tests passed in CI run 53. Recheck CI on the release commit.
- Parser location tracking and adversarial tests passed in CI run 53.
- Redis integration, concurrency and expiry tests passed in CI run 53.
- The [release review](docs/RELEASE-REVIEW.md) records privacy, accessibility and failure behavior. Re-run CI for the release commit.

## Completion rules
- Never claim a feature is complete without implementation and tests.
- Never silently translate unsupported syntax.
- Never treat browser-side checks or client-reported signals as authoritative security controls.
- Work directly on main; do not create feature branches unless the repository owner explicitly changes this instruction.


## Phase 9 — Extended translation and receiver controls

- [x] Preserve the legacy literal source mode.
- [x] Implement deterministic static source mode with explicit limits and diagnostics.
- [x] Add Python and Node.js JavaScript byte output.
- [x] Add optional origin policy and one-time nonce receiver integration.
- [x] Add bounded input reading and protect source and config paths.
- [x] Add unit and integration tests covering new features.
- [x] Confirm implementation CI, including Rust and Redis integration. [CI run 52763248469](https://github.com/EverlastingUc/consoler/actions/runs/52763248469) passed all nine jobs; each full suite passed 94 tests with no skips.

Full JavaScript semantics, runtime input, dynamic target programs and host APIs remain outside the documented compiler subset. A production deployment still needs host-owned authentication and storage.
