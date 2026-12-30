# Translator Specification

**Status:** The bounded parser and Electa backend are implemented for this output-only subset. C, C++, and Rust emitters, configuration loading, and the CLI are implemented.

## 1. Purpose

Consoler translates a small, documented JavaScript-like input language called `consoler-js` into source code for a selected target. The literal source mode supports Electa, C, C++, Rust, Python and Node.js JavaScript. Electa is the default.

This is a source-to-source compiler, not a browser DevTools replacement and not a runtime security mechanism.

## 2. Version 1 input language

The first version intentionally supports only one statement form:

```ebnf
program       = { output_statement } ;
output_statement = "console.log" , "(" , string_literal , ")" , [ ";" ] ;
string_literal  = double_quoted_string | single_quoted_string ;
```

String literals support UTF-8 text and a deliberately limited escape set: `\\`, `\n`, `\r`, `\t`, `\"`, and `\'`. Invalid escapes and unterminated strings are errors with line and column information.

No variables, expressions, imports, function calls other than console.log, templates, comments, or arbitrary JavaScript are supported in v1. Unsupported syntax must be rejected; it must never be guessed or passed through.

## 3. Semantics

- Each console.log statement emits the decoded string followed by one line-feed byte (LF, 0x0A), matching the newline behavior expected from console.log.
- Strings are encoded as UTF-8 bytes before target lowering.
- Statements are emitted in source order.
- Empty strings are valid.
- No source statement is executed during translation.

## 4. Electa backend

Electa is a stateful six-bit encoded esoteric language. Its source is not a textual spelling of ordinary instructions. The backend must generate a valid Electa instruction stream and encode each opcode using the current decoder key exactly as specified by the Electa language specification.

For the first output-only subset, the backend may use only:
- INC (opcode 1),
- DEC (opcode 2),
- EMIT (opcode 5),
- HALT (opcode 15).

The Electa machine starts with a zeroed data tape and key zero. To emit each UTF-8 byte:
1. Move the current data cell from its previous byte value to the desired byte value using the shorter sequence of INC or DEC operations (modulo 256).
2. Emit the current byte.
3. Update the decoder key after every instruction using the normative Electa formula and post-instruction machine state.
4. Encode each opcode as source symbol S = opcode XOR key, then map S through the exact Electa source alphabet.
5. Append an encoded HALT instruction.

The encoder must be tested against the Electa interpreter. Unit tests decode the emitted output-only instruction subset and check byte-for-byte output. CI also runs generated fixtures through the pinned Neutron v1.0.0 reference parser and runtime. Generated Electa source is capped at 1 MiB of symbols. The CLI omits its trailing source newline when that newline would exceed the lexer limit.

## 5. Output and execution boundary

- Translation returns source text and diagnostics only.
- The default output extension for the Electa target is .el.
- The translator must not spawn a shell, invoke a compiler, or execute generated output.
- Building or running generated source, if ever offered, must be a separate explicit user action.
- The CLI must not overwrite an existing output file unless the user explicitly requests it.

## 6. Configuration

The project configuration file is `.consoler.console`, encoded as UTF-8 JSON:

```json
{
  "version": 1,
  "translation": {
    "source": "consoler-js",
    "target": "electa"
  }
}
```

Rules:
- version must equal 1.
- source must equal `consoler-js` for this grammar or `consoler-js-static` for the opt-in [static mode](STATIC-SOURCE.md).
- target must be one of the implemented backend identifiers.
- The target is required. The starter configuration selects `electa`.
- Unknown keys and invalid values must produce clear configuration errors.
- Configuration is data; it must never be evaluated as code.

## 7. Diagnostics

Every parse or configuration error should include:
- a stable error code;
- a concise message;
- one-based line and column when the error relates to source text.

The translator must fail on unsupported syntax rather than emitting partial or misleading output.

## 8. Future compatibility

C, C++, and Rust backends must preserve the defined output semantics for supported input. If a target cannot represent a source construct without changing behavior, the backend must reject it or document a precise, tested mapping. A target is not supported until conformance tests pass.

## Native target semantics

C, C++, and Rust emit byte arrays containing each string's UTF-8 encoding
followed by LF. This preserves embedded NUL and avoids source-language
escaping differences. C and C++ set binary stdout on Windows. Write or
flush failures cause a nonzero exit. Native output is limited to 1 MiB.
The translator never invokes a compiler or runs generated programs.

## Extended static mode

The separate static source mode has its own grammar and resource limits. It produces the same output IR and preserves only the deterministic output behavior of supported closed programs. See [STATIC-SOURCE.md](STATIC-SOURCE.md).
