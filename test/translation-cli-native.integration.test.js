import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/consoler.js", import.meta.url));

for (const [target, extension, compiler] of [
  ["c", "c", "cc"], ["cpp", "cpp", "c++"], ["rust", "rs", "rustc"]
]) {
  test(`translation CLI produces executable ${target} with exact UTF-8 output`, async (t) => {
    if (spawnSync(compiler, ["--version"]).status !== 0) return t.skip(`${compiler} unavailable`);
    const cwd = await mkdtemp(path.join(tmpdir(), "consoler-native-e2e-"));
    t.after(() => rm(cwd, { recursive: true, force: true }));
    await writeFile(path.join(cwd, ".consoler.console"), JSON.stringify({
      version: 1, translation: { source: "consoler-js", target }
    }));
    await writeFile(path.join(cwd, "input.js"), 'console.log("नमस्ते 🦋"); console.log("line\\nnext"); console.log("");');
    const translated = spawnSync(process.execPath, [cli, "translate", "input.js"], { cwd, encoding: "utf8" });
    assert.equal(translated.status, 0, translated.stderr);
    const binary = path.join(cwd, process.platform === "win32" ? "program.exe" : "program");
    const build = spawnSync(compiler, [path.join(cwd, "input." + extension), "-o", binary], {
      cwd, encoding: "utf8", timeout: 60_000
    });
    assert.equal(build.status, 0, build.stderr || build.error?.message);
    const run = spawnSync(binary, [], { cwd, timeout: 10_000 });
    assert.equal(run.status, 0, run.stderr?.toString());
    assert.deepEqual(run.stdout, Buffer.from("नमस्ते 🦋\nline\nnext\n\n"));
  });
}
