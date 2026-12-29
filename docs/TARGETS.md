# Translation targets

| Identifier | Language | Status | Output extension |
|---|---|---|---|
| `electa` | Electa | Implemented | `.el` |
| `c` | C | Planned | `.c` |
| `cpp` | C++ | Planned | `.cpp` |
| `rust` | Rust | Planned | `.rs` |

The v1 configuration loader accepts only `electa`. Add each planned identifier to the runtime allowlist only when its emitter, CLI routing, and conformance tests are implemented. Generated source remains output-only. Tests should compare UTF-8 bytes and newline behavior for empty strings, escapes, Unicode, and multiple statements.
