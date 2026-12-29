import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { emitElecta } from "../src/translator/electa.js";
import { parseConsoler } from "../src/translator/parser.js";
import { emitC, emitCpp, emitRust } from "../src/translator/native.js";

const cli = fileURLToPath(new URL("../bin/consoler.js", import.meta.url));
const targets = [
  ["c", "c", "cc", emitC],
  ["cpp", "cpp", "c++", emitCpp],
  ["rust", "rs", "rustc", emitRust]
];
const values = ["", "Hello", "é नमस्ते 🦋", 'quote " and slash \\', "line\nnext\tend", "\0"];
const program = {type: "Program", sourceLanguage: "consoler-js",
  statements: values.map(value => ({type: "OutputStatement", value, line: 1, column: 1}))};
const expected = Buffer.from(values.map(v => v + "\n").join(""));

for (const [target, ext, compiler, emit] of targets) {
  test(target + " output is deterministic and validates inputs", () => {
    assert.equal(emit(program), emit(program));
    assert.throws(() => emit(null), TypeError);
    assert.throws(() => emit({...program, statements: [{}]}), TypeError);
    assert.throws(() => emit({...program, statements: [{type: "OutputStatement", value: "x".repeat(1048576)}]}),
      error => error.code === "T001");
  });
  test(target + " compiled output preserves exact UTF-8 bytes", async (t) => {
    if (spawnSync(compiler, ["--version"]).status !== 0) return t.skip(compiler + " unavailable");
    const dir = await mkdtemp(path.join(os.tmpdir(), "consoler-native-"));
    t.after(() => rm(dir, {recursive: true, force: true}));
    let reference = expected;
    if (process.env.NEUTRON_PATH) {
      const { parse } = await import(pathToFileURL(resolve(process.env.NEUTRON_PATH, "src/parser.js")).href);
      const { execute } = await import(pathToFileURL(resolve(process.env.NEUTRON_PATH, "src/runtime.js")).href);
      const result = execute(parse(emitElecta(program)));
      assert.equal(result.status, "HALTED");
      reference = Buffer.from(result.output);
      assert.deepEqual(reference, expected);
    }
    for (const [name, input, output] of [["text", program, reference], ["empty", parseConsoler(""), Buffer.alloc(0)]]) {
      const source = path.join(dir, name + "." + ext);
      const binary = path.join(dir, name + (process.platform === "win32" ? ".exe" : ""));
      await writeFile(source, emit(input));
      const build = spawnSync(compiler, [source, "-o", binary], {encoding: "utf8"});
      assert.equal(build.status, 0, build.stderr);
      const run = spawnSync(binary);
      assert.equal(run.status, 0);
      assert.deepEqual(run.stdout, output);
    }
  });
  test(target + " CLI routes config to the correct extension", async (t) => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "consoler-target-"));
    t.after(() => rm(dir, {recursive: true, force: true}));
    await writeFile(path.join(dir, ".consoler.console"), JSON.stringify({version: 1, translation: {source: "consoler-js", target}}));
    await writeFile(path.join(dir, "input.js"), 'console.log("Hello");');
    const run = spawnSync(process.execPath, [cli, "translate", "input.js"], {cwd: dir, encoding: "utf8"});
    assert.equal(run.status, 0, run.stderr);
    assert.equal(await readFile(path.join(dir, "input." + ext), "utf8"), emit(parseConsoler('console.log("Hello");')) + "\n");
  });
}
