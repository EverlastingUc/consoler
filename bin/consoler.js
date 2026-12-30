#!/usr/bin/env node
import { open, writeFile, realpath, mkdtemp, rename, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../src/config.js";
import { parseConsoler } from "../src/translator/parser.js";
import { emitC, emitCpp, emitRust, emitPython, emitJavaScript } from "../src/translator/native.js";
import { compileStaticConsoler } from "../src/translator/static.js";
import { emitElecta } from "../src/translator/electa.js";

async function readSource(inputPath) {
  const handle=await open(inputPath,"r");
  try {
    const info=await handle.stat();
    if(!info.isFile()||info.size>1_048_576)throw new Error("Input must be a regular file within 1 MiB.");
    const buffer=Buffer.alloc(1_048_577);
    let offset=0;
    while(offset<buffer.length){
      const {bytesRead}=await handle.read(buffer,offset,buffer.length-offset,null);
      if(!bytesRead)break;
      offset+=bytesRead;
    }
    if(offset>1_048_576)throw new Error("Input exceeds the 1 MiB limit.");
    return new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,offset));
  } finally {await handle.close();}
}

async function canonicalDestination(outputPath) {
  const parent=await realpath(path.dirname(outputPath));
  return path.join(parent,path.basename(outputPath));
}

async function writeOutput(outputPath, content, force) {
  if(!force)return writeFile(outputPath,content,{encoding:"utf8",flag:"wx"});
  const temp=await mkdtemp(path.join(path.dirname(outputPath),".consoler-"));
  try {
    const staged=path.join(temp,"output");
    await writeFile(staged,content,{encoding:"utf8",flag:"wx"});
    await rename(staged,outputPath);
  } finally {await rm(temp,{recursive:true,force:true});}
}

const VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

function usage() {
  return [
    "Consoler — explicit source-to-source translation",
    "",
    "Usage:",
    "  consoler translate <input.js> [--config <path>] [--out <path>] [--force]",
    "  consoler --version",
    "",
    "Choose consoler-js for literal output or consoler-js-static for bounded deterministic programs.",
    "Translation writes source for the configured target; it never executes generated code.",
    "Existing output files are preserved unless --force is supplied."
  ].join("\n");
}

function parseArguments(args) {
  if (args.length === 1 && (args[0] === "--version" || args[0] === "-v")) {
    return { version: true };
  }
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    return { help: true };
  }
  if (args[0] !== "translate") {
    throw new Error(`Unknown command "${args[0]}".\n\n${usage()}`);
  }

  let input = null;
  let configPath = ".consoler.console";
  let output = null;
  let force = false;

  for (let index = 1; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--force") {
      force = true;
    } else if (argument === "--config" || argument === "--out") {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`Option ${argument} requires a path.`);
      }
      if (argument === "--config") configPath = value;
      else output = value;
      index += 1;
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown option "${argument}".`);
    } else if (input === null) {
      input = argument;
    } else {
      throw new Error("Only one input file may be translated at a time.");
    }
  }

  if (!input) throw new Error(`Missing input file.\n\n${usage()}`);
  return { input, configPath, output, force, help: false };
}

export async function runCli(args = process.argv.slice(2), cwd = process.cwd()) {
  const options = parseArguments(args);
  if (options.version) {
    process.stdout.write(`Consoler ${VERSION}\n`);
    return 0;
  }
  if (options.help) {
    process.stdout.write(usage() + "\n");
    return 0;
  }

  const config = await loadConfig({ cwd, configPath: options.configPath });
  const inputPath = path.resolve(cwd, options.input);
  const extension = { electa: "el", c: "c", cpp: "cpp", rust: "rs", python: "py", javascript: "js" }[config.translation.target];
  const outputPath = path.resolve(
    cwd,
    options.output ?? path.join(
      path.dirname(options.input),
      `${path.parse(options.input).name || "output"}${path.extname(options.input) === "." + extension ? ".translated" : ""}.${extension}`
    )
  );

  const destination = await canonicalDestination(outputPath);
  const inputReal = await realpath(inputPath);
  const configReal = await realpath(path.resolve(cwd, options.configPath));
  const pathKey = p => process.platform === "win32" ? p.toLowerCase() : p;
  if ([inputReal, configReal, inputPath, path.resolve(cwd, options.configPath)].some(p => pathKey(p) === pathKey(destination))) {
    throw new Error("Output path must not be the same as the input or configuration path.");
  }

  const source = await readSource(inputPath);
  const program = config.translation.source === "consoler-js-static"
    ? compileStaticConsoler(source) : parseConsoler(source);
  let generated;
  switch (config.translation.target) {
    case "electa":
      generated = emitElecta(program);
      break;
    case "c": generated = emitC(program); break;
    case "cpp": generated = emitCpp(program); break;
    case "rust": generated = emitRust(program); break;
    case "python": generated = emitPython(program); break;
    case "javascript": generated = emitJavaScript(program); break;
    default:
      throw new Error(`No backend is implemented for "${config.translation.target}".`);
  }

  try {
    // Electa's lexer counts whitespace toward its 1 MiB source limit.
    const terminator = config.translation.target === "electa" && generated.length === 1_048_576
      ? "" : "\n";
    await writeOutput(destination, generated + terminator, options.force);
  } catch (error) {
    if (error.code === "EEXIST") {
      throw new Error(
        `Output already exists: ${outputPath}. Use --force to replace it.`
      );
    }
    throw error;
  }

  process.stdout.write(`Translated ${inputPath} -> ${outputPath} (${config.translation.target} source only; not executed).\n`);
  return 0;
}

const invokedPath = process.argv[1]
  ? path.resolve(process.argv[1])
  : null;
if (invokedPath === fileURLToPath(import.meta.url)) {
  runCli().then(
    (code) => { process.exitCode = code; },
    (error) => {
      process.stderr.write(`Consoler: ${error.code ?? ""}${error.line ? " at " + error.line + ":" + error.column : ""} ${error.message}\n`);
      process.exitCode = 1;
    }
  );
}
