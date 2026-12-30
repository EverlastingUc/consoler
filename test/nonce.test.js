import test from "node:test";
import assert from "node:assert/strict";
import {createSignalNonceStore} from "../src/server/nonce.js";
import {createSignalReceiver} from "../src/server/receiver.js";
const signal={version:1,kind:"client-runtime-error",occurredAt:1,detailCode:"test"};
test("nonces are unique, principal bound, single use, bounded and expiring",()=>{
  let now=0;
  const store=createSignalNonceStore({ttlMs:10,maxOutstanding:2,maxPerPrincipal:1,now:()=>now});
  const token=store.issue("a"),other=store.issue("b");
  assert.match(token,/^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(token,other);
  assert.equal(store.issue("a"),null);
  assert.equal(store.issue("c"),null);
  assert.equal(store.consume("b",token),false);
  assert.equal(store.consume("a",token),true);
  assert.equal(store.consume("a",token),false);
  now=10;
  assert.equal(store.consume("b",other),false);
  assert.ok(store.issue("c"));
  store.clear();
});
test("receiver optionally enforces origin and nonce, including concurrent replay",async()=>{
  const store=createSignalNonceStore();
  const token=store.issue("a");
  let accepted=0;
  const receive=createSignalReceiver({authenticate:()=>"a",rateLimiter:{consume:()=>({allowed:true})},onSignal:()=>{accepted++;},authorizeOrigin:r=>r.headers.get("origin")==="https://example.test",nonceStore:store});
  const req=(nonce,origin="https://example.test")=>new Request("https://example.test/signals",{method:"POST",headers:{"content-type":"application/json","x-consoler-nonce":nonce,origin},body:JSON.stringify(signal)});
  assert.equal((await receive(req(token,"https://other.test"))).status,403);
  const responses=await Promise.all([receive(req(token)),receive(req(token))]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[202,409]);
  assert.equal(accepted,1);
});
test("receiver fails closed on origin and nonce backend failures",async()=>{
  const opts={authenticate:()=>"a",rateLimiter:{consume:()=>({allowed:true})},onSignal:()=>assert.fail("must not accept")};
  function req(){return new Request("https://example.test/signals",{method:"POST",headers:{"content-type":"application/json","x-consoler-nonce":"token"},body:JSON.stringify(signal)});}
  assert.equal((await createSignalReceiver({...opts,authorizeOrigin:()=>{throw Error("private")}})(req())).status,503);
  assert.equal((await createSignalReceiver({...opts,nonceStore:{consume:()=>{throw Error("private")}}})(req())).status,503);
});
