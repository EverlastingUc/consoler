import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compileStaticConsoler } from "../src/translator/static.js";
import { parseConfig } from "../src/config.js";
import { emitElecta } from "../src/translator/electa.js";
import { emitPython, emitJavaScript } from "../src/translator/native.js";
const cli = fileURLToPath(new URL("../bin/consoler.js", import.meta.url));
const source = `
  /* closed deterministic example */
  function twice(x) { return x * 2; }
  let total = 0;
  for (let i = 0; i < 5; i++) {
    if (i === 2) { continue; }
    total = total + twice(i);
  }
  while (true) { total++; break; }
  const greeting = "नमस्ते 🦋";
  if (total === 17 && true) { console.log(greeting + " " + total); }
  else { console.log("unexpected"); }
  console.log(5 % 2);
  console.log(false || true);
  console.log("a\\0b");
`;
const expected = Buffer.from("नमस्ते 🦋 17\n1\ntrue\na\0b\n");
test("static mode supports scoped declarations, functions, operators, conditions and loops", () => {
  const result=compileStaticConsoler(source);
  assert.deepEqual(Buffer.from(result.statements.map(s=>s.value+"\n").join("")),expected);
  assert(Object.isFrozen(result));
  assert(Object.isFrozen(result.statements));
  assert.equal(compileStaticConsoler("function f(n){if(n===0){return 1;}return n*f(n-1);} console.log(f(5));").statements[0].value,"120");
  assert.equal(compileStaticConsoler('let x=1; if(true){let x=2; console.log(x);} console.log(x);').statements.map(s=>s.value).join(","),"2,1");
});
test("static mode rejects invalid syntax, unapproved APIs, invalid types and unbounded computation", () => {
  for (const sample of [
    'console.log(process.env);','require("fs");','console.log(eval("1"));','let x=1; x=2; console.log(x); trailing',
    'const x=1; x=2;', 'console.log(1/0);', 'if(1){console.log(1);}', 'return 1;', 'break;',
    'console.log(missing);','function f(){ } console.log(f());','while(true){}',
    'function f(){return f();} console.log(f());', 'console.log('+ '1+'.repeat(130)+'1);',
    'let x="a"; while(true){x=x+x;}','function f(x,x){return x;}','console.log(9007199254740992);'
  ]) assert.throws(()=>compileStaticConsoler(sample),{name:"ConsolerSyntaxError"},sample.slice(0,100));
});
test("explicit static config and legacy parser coexist",()=>{
  assert.equal(parseConfig(JSON.stringify({version:1,translation:{source:"consoler-js-static",target:"python"}})).translation.source,"consoler-js-static");
});
for(const [target,extension,compiler] of [["c","c","cc"],["cpp","cpp","c++"],["rust","rs","rustc"],["python","py","python3"],["javascript","js",process.execPath]]){
  test("static CLI emits executable "+target+" with exact output",async t=>{
    if(spawnSync(compiler,["--version"]).status!==0)return t.skip(compiler+" unavailable");
    const cwd=await mkdtemp(path.join(tmpdir(),"consoler-static-"));
    t.after(()=>rm(cwd,{recursive:true,force:true}));
    await writeFile(path.join(cwd,".consoler.console"),JSON.stringify({version:1,translation:{source:"consoler-js-static",target}}));
    await writeFile(path.join(cwd,"input.js"),source);
    const translated=spawnSync(process.execPath,[cli,"translate","input.js"],{cwd,encoding:"utf8",timeout:10000});
    assert.equal(translated.status,0,translated.stderr);
    assert.equal(await readFile(path.join(cwd,"input.js"),"utf8"),source);
    const file=path.join(cwd,target==="javascript"?"input.translated.js":"input."+extension);
    let run;
    if(target==="python"||target==="javascript")run=spawnSync(compiler,[file],{cwd,timeout:10000});
    else {
      const exe=path.join(cwd,process.platform==="win32"?"program.exe":"program");
      const build=spawnSync(compiler,[file,"-o",exe],{cwd,encoding:"utf8",timeout:60000});
      assert.equal(build.status,0,build.stderr);
      run=spawnSync(exe,[],{cwd,timeout:10000});
    }
    assert.equal(run.status,0,run.stderr?.toString());
    assert.deepEqual(run.stdout,expected);
  });
}
test("static Electa output matches the Neutron runtime",{skip:!process.env.NEUTRON_PATH},async()=>{
  const root=process.env.NEUTRON_PATH;
  const {parse}=await import(pathToFileURL(path.resolve(root,"src/parser.js")));
  const {execute}=await import(pathToFileURL(path.resolve(root,"src/runtime.js")));
  const result=execute(parse(emitElecta(compileStaticConsoler(source))),{fuel:1_048_576});
  assert.equal(result.status,"HALTED");
  assert.deepEqual(Buffer.from(result.output),expected);
});
test("empty new backends emit valid output source",()=>{
  const empty=compileStaticConsoler("");
  assert.match(emitPython(empty),/bytes.fromhex\(""\)/);
  assert.match(emitJavaScript(empty),/Buffer.from\("", "hex"\)/);
});
