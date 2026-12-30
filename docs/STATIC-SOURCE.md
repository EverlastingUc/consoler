# Static source mode

Set the configuration source to `consoler-js-static` with schema version 1.
The legacy `consoler-js` parser remains unchanged. The new compiler parses
and evaluates its own bounded expression language, then lowers the resulting
output to the common output IR. It never evaluates JavaScript host code,
invokes compilers, accesses files through source programs, or executes
generated programs. Every target emits an equivalent output program for a
closed deterministic source. The target source does not retain variables,
functions or control flow after lowering.

## Supported syntax

- Strings with single or double quotes and escapes for backslash, quotes,
  n, r, t and standalone 0. Decimal numbers, true and false.
- ASCII identifiers, let and const with initializers and assignment to let.
- Binary arithmetic +, -, *, /, %, numeric comparisons, strict equality
  and inequality, boolean &&, || and !, unary + and -.
- String concatenation with + and primitive values. Numeric operators require
  numbers, logical operators and conditions require booleans. Nonfinite
  results and integers outside the safe integer range are rejected.
- One argument to console.log, converted to a string followed by LF.
- If/else blocks, while and C-style for with optional conditions and updates,
  assignment, postfix ++ and -- as statements or for updates.
- Top-level named functions with positional parameters and explicit return
  values. Calls are expressions. Functions see global bindings and their own
  local scope, not the caller's locals. Function names occupy a separate
  namespace. Blocks create lexical variable scopes.
- Break and continue within loops, line and block comments. Semicolons are
  required on simple statements. Blocks require braces.

Only the documented subset is supported. No arbitrary JavaScript, input,
object access, arrays, host APIs, async execution or imports. Syntax is checked
throughout the program. Value-dependent errors are checked as paths are
evaluated. A function invocation without a return value is rejected.

## Resource limits

Source and output are each limited to 1 MiB of UTF-8, with stricter limits
possible in target encoders. The parser accepts at most 100,000 tokens and
64 levels of expression or syntax nesting. Evaluation has a 100,000 step
budget, a 64 call depth limit and a cumulative 16 MiB budget for constructed
strings. Limit errors abort compilation. No partial output file is written
for parser or evaluation errors.

## API

```js
import { compileStaticConsoler } from "consoler/translator/static";
import { emitElecta } from "consoler/translator/electa";

const ir = compileStaticConsoler("let x=2; console.log(x+3);");
const source = emitElecta(ir);
```

The IR is compatible with all six output emitters. Generated code can be run
separately in the target runtime.
