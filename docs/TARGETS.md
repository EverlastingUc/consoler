# Translation targets

| Identifier | Language | Status | Output extension |
|---|---|---|---|
| `electa` | Electa | Implemented | `.el` |
| `c` | C | Implemented | `.c` |
| `cpp` | C++ | Implemented | `.cpp` |
| `rust` | Rust | Implemented | `.rs` |

The v1 loader requires an explicit target. Native backends emit UTF-8 bytes
followed by LF for each supported output statement. C and C++ use binary
stdout on Windows. Generated source is returned or written without execution.
Compiler conformance tests compare actual output bytes when compilers are
available. The Linux CI workflow requires C, C++, and Rust compilers.
