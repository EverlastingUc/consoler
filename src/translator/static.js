import { ConsolerSyntaxError } from "./parser.js";

const LIMIT = 1_048_576;
const MAX_TOKENS = 100_000;
const MAX_STEPS = 100_000;
const MAX_DEPTH = 64;
const RESERVED = new Set("let const function return if else while for break continue true false console log".split(" "));
const enc = new TextEncoder();

function tokenize(source) {
  if (typeof source !== "string") throw new TypeError("Source must be a string.");
  if (enc.encode(source).length > LIMIT) throw new ConsolerSyntaxError("S001", "Source too large.", 1, 1);
  const tokens = [];
  let i = 0, line = 1, column = 1;
  const point = () => ({ line, column });
  const fail = (message, p = point()) => { throw new ConsolerSyntaxError("S002", message, p.line, p.column); };
  function take() {
    const ch = source[i++];
    if (ch === "\n") { line++; column = 1; } else column++;
    return ch;
  }
  function add(kind, value, p) {
    if (tokens.length >= MAX_TOKENS) fail("Token limit exceeded.", p);
    tokens.push({ kind, value, ...p });
  }
  while (i < source.length) {
    const p = point(), ch = source[i];
    if (" \t\r\n".includes(ch)) { take(); continue; }
    if (source.startsWith("//", i)) {
      while (i < source.length && !/[\r\n]/.test(source[i])) take();
      continue;
    }
    if (source.startsWith("/*", i)) {
      take(); take();
      while (i < source.length && !source.startsWith("*/", i)) take();
      if (i >= source.length) fail("Unterminated comment.", p);
      take(); take(); continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = take();
      let value = "", closed = false;
      const escapes = new Map([["n","\n"],["r","\r"],["t","\t"],["0","\0"],["\\","\\"],['"','"'],["'","'"]]);
      while (i < source.length) {
        const c = take();
        if (c === quote) { closed = true; break; }
        if (c === "\n" || c === "\r") fail("Unterminated string.", p);
        if (c === "\\") {
          const e = take();
          if (!escapes.has(e) || (e === "0" && /[0-9]/.test(source[i] ?? ""))) fail("Unsupported escape.", p);
          value += escapes.get(e);
        } else value += c;
      }
      if (!closed) fail("Unterminated string.", p);
      add("literal", value, p); continue;
    }
    if (/[0-9]/.test(ch)) {
      const start = i;
      while (i < source.length && /[0-9]/.test(source[i])) take();
      if (source[i] === ".") { take(); if (!/[0-9]/.test(source[i] ?? "")) fail("Expected fractional digits."); while (i < source.length && /[0-9]/.test(source[i])) take(); }
      const n = Number(source.slice(start, i));
      if (!Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n))) fail("Numeric literal out of range.", p);
      add("literal", n, p); continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      while (i < source.length && /[A-Za-z0-9_$]/.test(source[i])) take();
      const name = source.slice(start, i);
      if (name === "true" || name === "false") add("literal", name === "true", p);
      else add(RESERVED.has(name) ? name : "id", name, p);
      continue;
    }
    const op = ["===", "!==", "<=", ">=", "&&", "||", "++", "--"].find(s => source.startsWith(s, i));
    if (op) { for (const _ of op) take(); add(op, op, p); continue; }
    if ("+-*/%<>=!(),.;{}".includes(ch)) { take(); add(ch, ch, p); continue; }
    fail("Unsupported character.", p);
  }
  add("eof", null, point());
  return tokens;
}

function parse(source) {
  const tokens = tokenize(source);
  let i = 0, depth = 0;
  const current = () => tokens[i];
  const at = kind => current().kind === kind;
  function fail(message, t = current()) { throw new ConsolerSyntaxError("S003", message, t.line, t.column); }
  function consume(kind) { if (!at(kind)) fail("Expected " + kind + "."); return tokens[i++]; }
  function maybe(kind) { if (at(kind)) { i++; return true; } return false; }
  function nested(fn) {
    if (++depth > MAX_DEPTH) fail("Syntax nesting limit exceeded.");
    try { return fn(); } finally { depth--; }
  }
  const priorities = new Map([["||",1],["&&",2],["===",3],["!==",3],["<",4],[">",4],["<=",4],[">=",4],["+",5],["-",5],["*",6],["/",6],["%",6]]);
  function expression(min = 1) {
    return nested(() => {
      const t = current();
      let node;
      if (at("literal")) { i++; node = { kind:"literal", value:t.value, t, height:1 }; }
      else if (maybe("(")) { node = expression(); consume(")"); }
      else if (maybe("!") || maybe("-") || maybe("+")) { const arg = expression(7); node = { kind:"unary", op:t.kind, arg, t, height:arg.height+1 }; }
      else if (at("id")) {
        i++;
        if (maybe("(")) {
          const args = [];
          if (!at(")")) { do { args.push(expression()); } while (maybe(",")); }
          consume(")");
          node = { kind:"call", name:t.value, args, t, height:1+args.reduce((m,a)=>Math.max(m,a.height),0) };
        } else node = { kind:"name", name:t.value, t, height:1 };
      } else fail("Expected expression.");
      while (priorities.has(current().kind) && priorities.get(current().kind) >= min) {
        const op = tokens[i++];
        const right = expression(priorities.get(op.kind)+1);
        node = { kind:"binary", op:op.kind, left:node, right, t:op, height:1+Math.max(node.height,right.height) };
        if (node.height > MAX_DEPTH) fail("Expression nesting limit exceeded.", op);
      }
      if (node.height > MAX_DEPTH) fail("Expression nesting limit exceeded.", t);
      return node;
    });
  }
  function declaration() {
    const t = tokens[i++];
    const name = consume("id").value;
    consume("=");
    return { kind:"decl", name, mutable:t.kind==="let", value:expression(), t };
  }
  function assignment() {
    const t = consume("id");
    if (maybe("++") || maybe("--")) {
      const op = tokens[i-1].kind === "++" ? "+" : "-";
      return {kind:"assign", name:t.value, t, value:{kind:"binary",op,t,left:{kind:"name",name:t.value,t},right:{kind:"literal",value:1,t}}};
    }
    consume("=");
    return {kind:"assign",name:t.value,value:expression(),t};
  }
  function block(ctx) {
    consume("{");
    const body = [];
    while (!at("}")) {
      if (at("eof")) fail("Unterminated block.");
      body.push(statement(ctx));
    }
    consume("}"); return body;
  }
  function statement(ctx) {
    return nested(() => {
      const t = current();
      if (at("let") || at("const")) { const n=declaration();consume(";");return n; }
      if (at("id")) { const n=assignment();consume(";");return n; }
      if (maybe("console")) {
        consume(".");consume("log");consume("(");
        const value=expression();consume(")");consume(";");
        return {kind:"output",value,t};
      }
      if (maybe("if")) {
        consume("(");const cond=expression();consume(")");
        const yes=block({...ctx,top:false});
        const no=maybe("else")?block({...ctx,top:false}):[];
        return {kind:"if",cond,yes,no,t};
      }
      if (maybe("while")) {
        consume("(");const cond=expression();consume(")");
        return {kind:"while",cond,body:block({...ctx,top:false,loop:true}),t};
      }
      if (maybe("for")) {
        consume("(");
        const init=at(";")?null:(at("let")||at("const")?declaration():assignment());consume(";");
        const cond=at(";")?null:expression();consume(";");
        const update=at(")")?null:assignment();consume(")");
        return {kind:"for",init,cond,update,body:block({...ctx,top:false,loop:true}),t};
      }
      if (maybe("function")) {
        if (!ctx.top) fail("Functions must be declared at top level.",t);
        const name=consume("id").value;
        consume("(");const params=[];
        if (!at(")")) { do {const p=consume("id");if(params.includes(p.value))fail("Duplicate parameter.",p);params.push(p.value);}while(maybe(",")); }
        consume(")");
        return {kind:"function",name,params,body:block({top:false,loop:false,fn:true}),t};
      }
      if (maybe("return")) {
        if(!ctx.fn)fail("Return outside function.",t);
        const value=expression();consume(";");return {kind:"return",value,t};
      }
      if (maybe("break") || maybe("continue")) {
        if(!ctx.loop)fail("Loop control outside loop.",t);
        consume(";");return {kind:t.kind,t};
      }
      fail("Unsupported statement.",t);
    });
  }
  const body=[];
  while(!at("eof"))body.push(statement({top:true,loop:false,fn:false}));
  return body;
}

/** Lower closed, deterministic source to the existing output IR without evaluating host-language code. */
export function compileStaticConsoler(source) {
  const ast=parse(source);
  const global={values:new Map(),parent:null};
  const scope=parent=>({values:new Map(),parent});
  const functions=new Map(), output=[];
  let steps=0, callDepth=0, bytes=0, stringWork=0;
  const fail=(t,message,code="S004")=>{throw new ConsolerSyntaxError(code,message,t.line,t.column);};
  const tick=t=>{if(++steps>MAX_STEPS)fail(t,"Evaluation step limit exceeded.","S005");};
  const bounded=(v,t)=>{
    if(typeof v==="number"&&(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v))))fail(t,"Numeric result out of range.");
    if(typeof v==="string"){
      if(v.length>LIMIT)fail(t,"String limit exceeded.","S005");
      const size=enc.encode(v).length;
      stringWork+=size;
      if(size>LIMIT||stringWork>16*LIMIT)fail(t,"String work limit exceeded.","S005");
    }
    return v;
  };
  function lookup(env,name,t) {
    for(let e=env;e;e=e.parent)if(e.values.has(name))return e.values.get(name);
    fail(t,"Unknown variable "+name+".");
  }
  function define(env,name,value,mutable,t) {
    if(env.values.has(name)||(env===global&&functions.has(name)))fail(t,"Duplicate binding "+name+".");
    env.values.set(name,{value,mutable});
  }
  function boolean(v,t){if(typeof v!=="boolean")fail(t,"Expected boolean.");return v;}
  function number(v,t){if(typeof v!=="number")fail(t,"Expected number.");return v;}
  function value(n,env) {
    tick(n.t);
    switch(n.kind){
      case "literal":return n.value;
      case "name":return lookup(env,n.name,n.t).value;
      case "unary":{
        const a=value(n.arg,env);
        return n.op==="!"?!boolean(a,n.t):bounded(n.op==="-"?-number(a,n.t):number(a,n.t),n.t);
      }
      case "binary":{
        const a=value(n.left,env);
        if(n.op==="&&")return boolean(a,n.t)&&boolean(value(n.right,env),n.t);
        if(n.op==="||")return boolean(a,n.t)||boolean(value(n.right,env),n.t);
        const b=value(n.right,env);
        if(n.op==="===")return a===b;
        if(n.op==="!==")return a!==b;
        if(n.op==="+"&&(typeof a==="string"||typeof b==="string"))return bounded(String(a)+String(b),n.t);
        const x=number(a,n.t),y=number(b,n.t);
        switch(n.op){
          case "+":return bounded(x+y,n.t);
          case "-":return bounded(x-y,n.t);
          case "*":return bounded(x*y,n.t);
          case "/":return bounded(x/y,n.t);
          case "%":return bounded(x%y,n.t);
          case "<":return x<y;
          case ">":return x>y;
          case "<=":return x<=y;
          case ">=":return x>=y;
        }
        break;
      }
      case "call":{
        const fn=functions.get(n.name);
        if(!fn||fn.params.length!==n.args.length)fail(n.t,"Unknown function or incorrect argument count.");
        if(++callDepth>MAX_DEPTH)fail(n.t,"Function call depth exceeded.","S005");
        try {
          const args=n.args.map(a=>value(a,env));
          const local=scope(global);
          fn.params.forEach((p,i)=>define(local,p,args[i],true,n.t));
          const result=run(fn.body,local);
          if(result?.kind!=="return")fail(n.t,"Function must return a value.");
          return result.value;
        } finally {callDepth--;}
      }
    }
    fail(n.t,"Invalid expression.");
  }
  function run(list,env){
    for(const n of list){const result=step(n,env);if(result)return result;}
  }
  function step(n,env){
    tick(n.t);
    switch(n.kind){
      case "function":break;
      case "decl":define(env,n.name,value(n.value,env),n.mutable,n.t);break;
      case "assign":{
        const binding=lookup(env,n.name,n.t);
        if(!binding.mutable)fail(n.t,"Cannot assign to const.");
        binding.value=value(n.value,env);break;
      }
      case "output":{
        const raw=String(value(n.value,env));
        bytes+=enc.encode(raw).length+1;
        if(bytes>LIMIT)fail(n.t,"Output byte limit exceeded.","S005");
        output.push(Object.freeze({type:"OutputStatement",value:raw,line:n.t.line,column:n.t.column}));break;
      }
      case "if":return run(boolean(value(n.cond,env),n.t)?n.yes:n.no,scope(env));
      case "while":
      case "for":{
        const local=scope(env);
        if(n.init)step(n.init,local);
        while(!n.cond||boolean(value(n.cond,local),n.t)){
          tick(n.t);
          const result=run(n.body,scope(local));
          if(result?.kind==="return")return result;
          if(result?.kind==="break")break;
          if(n.update)step(n.update,local);
        }
        break;
      }
      case "return":return {kind:"return",value:value(n.value,env)};
      case "break":case "continue":return {kind:n.kind};
      default:fail(n.t,"Invalid statement.");
    }
  }
  for(const n of ast)if(n.kind==="function"){
    if(functions.has(n.name))fail(n.t,"Duplicate function.");
    functions.set(n.name,n);
  }
  run(ast,global);
  return Object.freeze({type:"Program",sourceLanguage:"consoler-js",statements:Object.freeze(output)});
}
