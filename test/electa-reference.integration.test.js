import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { emitElecta } from "../src/translator/electa.js";
import { parseConsoler } from "../src/translator/parser.js";

const neutronPath = process.env.NEUTRON_PATH;

test("generated source executes in the Neutron Electa reference runtime", {
  skip: !neutronPath
}, async () => {
  const parserUrl = pathToFileURL(resolve(neutronPath, "src/parser.js"));
  const runtimeUrl = pathToFileURL(resolve(neutronPath, "src/runtime.js"));
  const { parse } = await import(parserUrl.href);
  const { execute } = await import(runtimeUrl.href);

  const fixtures = [
    ['console.log("Hii")', "Hii\n"],
    ['console.log("")', "\n"],
    ['console.log("A"); console.log("B")', "A\nB\n"],
    ['console.log("Hello, π 🚀")', "Hello, π 🚀\n"]
  ];

  for (const [input, expectedOutput] of fixtures) {
    const generated = emitElecta(parseConsoler(input));
    const result = execute(parse(generated));
    assert.equal(result.status, "HALTED");
    assert.deepEqual(
      [...result.output],
      [...new TextEncoder().encode(expectedOutput)]
    );
  }
});

test("generated Electa respects the reference alphabet and exact fuel boundary", {
  skip: !neutronPath
}, async () => {
  const { SOURCE_ALPHABET } = await import(pathToFileURL(resolve(neutronPath, "src/lexer.js")).href);
  const { parse } = await import(pathToFileURL(resolve(neutronPath, "src/parser.js")).href);
  const { execute } = await import(pathToFileURL(resolve(neutronPath, "src/runtime.js")).href);
  const values = ["", "ASCII !~", "नमस्ते 🦋", "line\nnext\r\t"];
  const program = {
    type: "Program", sourceLanguage: "consoler-js",
    statements: values.map(value => ({ type: "OutputStatement", value }))
  };
  const generated = emitElecta(program);
  assert.ok([...generated].every(symbol => SOURCE_ALPHABET.includes(symbol)));
  const parsed = parse(generated);
  const complete = execute(parsed, { fuel: generated.length });
  assert.equal(complete.status, "HALTED");
  assert.deepEqual(Buffer.from(complete.output), Buffer.from(values.join("\n") + "\n"));
  const limited = execute(parsed, { fuel: generated.length - 1 });
  assert.equal(limited.status, "FUEL");
  assert.throws(() => parse("0".repeat(1_048_577)), error => error.code === "E005");
});

test("Consoler CLI output runs through the released Electa CLI with canonical bytes", {
  skip: !neutronPath
}, async (t) => {
  const cwd = await mkdtemp(path.join(tmpdir(), "consoler-electa-e2e-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const consolerCli = fileURLToPath(new URL("../bin/consoler.js", import.meta.url));
  const electaCli = resolve(neutronPath, "src/cli.js");
  const input = 'console.log("π 🚀"); console.log("line\\nnext\\r\\t"); console.log("");';
  const expected = Buffer.from("π 🚀\nline\nnext\r\t\n\n", "utf8");
  await writeFile(path.join(cwd, ".consoler.console"), JSON.stringify({
    version: 1, translation: { source: "consoler-js", target: "electa" }
  }));
  await writeFile(path.join(cwd, "input.js"), input);
  const translate = spawnSync(process.execPath, [consolerCli, "translate", "input.js"], {
    cwd, encoding: "utf8"
  });
  assert.equal(translate.status, 0, translate.stderr);
  const run = spawnSync(process.execPath, [electaCli, path.join(cwd, "input.el")], {
    cwd, encoding: "utf8"
  });
  const atoms = [...expected].map(byte => "~" + byte.toString(16).toUpperCase().padStart(2, "0"));
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, `< [ ${atoms.join(" ")} ] ; HALTED >\n`);
  assert.equal(run.stderr, "");
  const exhausted = spawnSync(process.execPath, [electaCli, path.join(cwd, "input.el"), "--fuel", "0"], {
    cwd, encoding: "utf8"
  });
  assert.equal(exhausted.status, 3, exhausted.stderr);
  assert.equal(exhausted.stdout, "< [ ] ; FUEL >\n");
});
