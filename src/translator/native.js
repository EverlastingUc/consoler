import { ConsolerTranslationError } from "./electa.js";

const MAX_OUTPUT_BYTES = 1_048_576;
const encoder = new TextEncoder();

function outputBytes(program) {
  if (!program || program.type !== "Program" || program.sourceLanguage !== "consoler-js" ||
      !Array.isArray(program.statements)) {
    throw new TypeError("Expected a parsed consoler-js Program.");
  }
  const bytes = [];
  for (const statement of program.statements) {
    if (!statement || statement.type !== "OutputStatement" || typeof statement.value !== "string") {
      throw new TypeError("Program contains an invalid OutputStatement.");
    }
    if (statement.value.length + bytes.length + 1 > MAX_OUTPUT_BYTES) {
      throw new ConsolerTranslationError("T001", "Generated output exceeds the 1 MiB byte limit.");
    }
    const encoded = encoder.encode(statement.value);
    if (encoded.length + bytes.length + 1 > MAX_OUTPUT_BYTES) {
      throw new ConsolerTranslationError("T001", "Generated output exceeds the 1 MiB byte limit.");
    }
    for (const byte of encoded) bytes.push(byte);
    bytes.push(10);
  }
  return bytes;
}

function rows(bytes) {
  const result = [];
  for (let i = 0; i < bytes.length; i += 16) {
    result.push("    " + bytes.slice(i, i + 16).map(b => "0x" + b.toString(16).padStart(2, "0")).join(", "));
  }
  return result.join(",\n");
}

function cFamily(program, cpp) {
  const bytes = outputBytes(program);
  const headers = cpp ? "#include <cstdio>" : "#include <stdio.h>";
  const io = cpp ? "std::" : "";
  return [
    headers,
    "#ifdef _WIN32", "#include <fcntl.h>", "#include <io.h>", "#endif",
    "", "int main(void) {",
    "#ifdef _WIN32", "    if (_setmode(_fileno(stdout), _O_BINARY) == -1) return 1;", "#endif",
    ...(bytes.length ? [
      "    static const unsigned char data[] = {", rows(bytes), "    };",
      `    if (${io}fwrite(data, 1, sizeof data, stdout) != sizeof data) return 1;`
    ] : []),
    `    return ${io}fflush(stdout) == 0 ? 0 : 1;`, "}"
  ].join("\n");
}

export function emitC(program) { return cFamily(program, false); }
export function emitCpp(program) { return cFamily(program, true); }
export function emitRust(program) {
  const bytes = outputBytes(program);
  return [
    "use std::io::{self, Write};", "",
    "fn main() -> io::Result<()> {",
    "    let data: &[u8] = &[", rows(bytes), "    ];",
    "    let stdout = io::stdout();", "    let mut out = stdout.lock();",
    "    out.write_all(data)?;", "    out.flush()", "}"
  ].join("\n");
}

/** Python 3 and Node.js output programs use encoded byte literals. */
export function emitPython(program) {
  const hex = Buffer.from(outputBytes(program)).toString("hex");
  return ["import sys", `sys.stdout.buffer.write(bytes.fromhex("${hex}"))`, "sys.stdout.buffer.flush()"].join("\n");
}

export function emitJavaScript(program) {
  const hex = Buffer.from(outputBytes(program)).toString("hex");
  return `process.stdout.write(Buffer.from("${hex}", "hex"));
`;
}
