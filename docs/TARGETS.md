# Translation targets

| Identifier | Language | Status | Output extension |
|---|---|---|---|
| `electa` | Electa | Implemented | `.el` |
| `c` | C | Implemented | `.c` |
| `cpp` | C++ | Implemented | `.cpp` |
| `rust` | Rust | Implemented | `.rs` |
| `python` | Python 3 | Implemented | `.py` |
| `javascript` | Node.js JavaScript | Implemented | `.js` |

The v1 loader requires an explicit target. Native backends emit UTF-8 bytes
followed by LF for each supported output statement. C and C++ use binary
stdout on Windows. Generated source is returned or written without execution.
Compiler conformance tests compare actual output bytes when compilers are
available. The Linux CI workflow requires C, C++, and Rust compilers.

Python writes bytes to sys.stdout.buffer and JavaScript writes a Buffer to process.stdout. JavaScript translation of a .js file defaults to .translated.js to protect the input. All six backends share the output IR. The static mode lowers closed source to this IR before emitting target text.
