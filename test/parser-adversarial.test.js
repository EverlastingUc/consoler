import test from "node:test";
import assert from "node:assert/strict";
import { parseConsoler, ConsolerSyntaxError } from "../src/translator/parser.js";

test("locations remain correct across many statements and errors", () => {
  const source = 'console.log("x");\n'.repeat(10000) + '  invalid';
  assert.throws(() => parseConsoler(source), e =>
    e instanceof ConsolerSyntaxError && e.line === 10001 && e.column === 3);
});

test("deterministic malformed inputs fail with syntax diagnostics", () => {
  let state = 1234567;
  const alphabet = "abc{}()'\\\"\n\r;012";
  for (let n = 0; n < 1000; n++) {
    let source = "!";
    for (let i = 0; i < n % 40; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      source += alphabet[state % alphabet.length];
    }
    assert.throws(() => parseConsoler(source), e =>
      e instanceof ConsolerSyntaxError && e.line >= 1 && e.column >= 1);
  }
});
