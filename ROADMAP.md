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
- [ ] Finalize assets, trust boundaries, abuse cases, and privacy requirements.
- [ ] Specify a small typed security API.
- [ ] Define development/production behavior and safe defaults.
- [ ] Define server-side verification examples and event schema.
- [ ] Review API design before implementation.

## Phase 2 — Security toolkit foundation
- [x] Implement the minimal explicit client signal API in src/index.js.
- [x] Keep client signals explicitly untrusted and caller-triggered.
- [x] Avoid browser API dependencies; the core API does not require optional browser APIs.
- [x] Add unit tests for normal reporting, missing callback, invalid input, callback failure, and disposal.
- [ ] Add server-side receiver examples and integration tests in Phase 3.

## Phase 3 — Server-side examples
- [x] Provide server-side signal validation and authorization integration examples.
- [x] Demonstrate bounded per-session rate limiting (single-process reference only).
- [x] Document replay limitations and server-issued one-time nonce requirements.
- [x] Document what must never be placed in browser code.
- [x] Add executable framework-neutral Fetch API receiver tests.
- [ ] Add a production shared-store rate-limit adapter.

## Phase 4 — Translator specification and parser
- [x] Define the initial source grammar and Electa output strategy in docs/TRANSLATOR-SPEC.md.
- [x] Define the supported JavaScript-like grammar and semantics.
- [x] Build a bounded parser and a small, typed intermediate representation.
- [x] Reject unsupported syntax with stable diagnostics and source locations.
- [x] Keep parsing deterministic; no eval or execution of input.
- [ ] Run parser tests in CI and add adversarial/fuzz-style parser cases.

## Phase 5 — Electa backend
- [x] Implement the Electa output backend as the default target for the initial output-only grammar.
- [x] Encode source symbols using the normative Electa alphabet and stateful key update.
- [x] Add byte-level output conformance tests for strings and output statements.
- [x] Keep generated output separate from execution.
- [x] Cross-check generated fixtures against the pinned Neutron reference runtime in CI.

## Phase 6 — Additional translation backends
- [ ] Implement C output.
- [ ] Implement C++ output.
- [ ] Implement Rust output.
- [ ] Add backend-specific tests and clearly document semantic differences.
- [ ] Do not label a target supported before its tests pass.

## Phase 7 — CLI and configuration
- [x] Parse and validate .consoler.console with strict version, key, source, and target checks.
- [x] Add explicit config selection and output-file handling to the translation CLI.
- [x] Add concise diagnostics and non-zero exit codes on errors.
- [x] Keep translation output-only; the CLI never executes generated programs.

## Phase 8 — Hardening and release
- [ ] Run the full test suite and security-focused tests.
- [ ] Audit dependencies (prefer none at runtime).
- [ ] Review privacy, accessibility, and failure behavior.
- [ ] Publish limitations, examples, changelog, and release notes.

## Documentation review notes

- Target identifiers and acceptance criteria are recorded in [TARGETS.md](docs/TARGETS.md).
- The [dependency inventory](docs/DEPENDENCY-REVIEW.md) records the current manifest and CI dependencies. The final release audit remains open.
- The [changelog](CHANGELOG.md) records the baseline and current limitations. Release hardening remains open.

## Implementation review notes

- The current threat model and API contract were reviewed against the implemented client and receiver. Deployment-specific review remains open.
- Native emitters and CLI routing are implemented. Compiler tests run in CI; confirm the new CI result before closing Phase 6.
- Parser location tracking is incremental and deterministic adversarial tests are present. Confirm CI before closing the remaining parser checklist item.
- An optional Redis adapter and integration tests are implemented. Verify Redis CI before closing Phase 3.
- The [release review](docs/RELEASE-REVIEW.md) records privacy, accessibility and failure behavior. Final release hardening remains open.

## Completion rules
- Never claim a feature is complete without implementation and tests.
- Never silently translate unsupported syntax.
- Never treat browser-side checks or client-reported signals as authoritative security controls.
- Work directly on main; do not create feature branches unless the repository owner explicitly changes this instruction.
