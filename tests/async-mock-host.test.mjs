import test from 'node:test';
import assert from 'node:assert/strict';
import {AsyncMockWorkbench} from '../workbench/async-mock-host.mjs';
import {generateMockCompletion} from '../workbench/mock-provider.mjs';

const ready=()=>{const h=new AsyncMockWorkbench();h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});return h;};
const send=(h,text)=>h.dispatch({type:'SUBMIT',text});
function deferred(){
  let resolve,reject;
  const promise=new Promise((a,b)=>{resolve=a;reject=b});
  return {promise,resolve,reject};
}

test('default provider port yields only diagnostic canned preview with zero real AI calls',async()=>{
  const h=ready();send(h,'Hi, Bless.');
  const result=await h.advance();
  assert.equal(result.status,'OFFLINE_PREVIEW_ONLY');
  assert.match(result.previewText,/sugar/);
  assert.equal(result.liveModelCalled,false);
  assert.equal(result.delivered,false);
  assert.equal(h.session.active,null);
});
test('queued turns process in receipt order, never concurrently',async()=>{
  const h=ready();
  send(h,'Hi, Bless.');
  send(h,'Can we compare two options?');
  assert.equal((await h.advance()).receiptId,1);
  assert.equal((await h.advance()).receiptId,2);
  assert.equal((await h.advance()).status,'NO_ACTIVE_QUESTION');
});
test('unknown synthetic prompt does not invoke even a mock port',async()=>{
  let count=0;
  const h=new AsyncMockWorkbench({port:{generate:async()=>{count++;throw Error('should not be called')}}});
  h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
  send(h,'A random user request');
  const r=await h.advance();
  assert.equal(r.status,'INPUT_BLOCKED');
  assert.equal(count,0);
});
test('simultaneous advance requests share a single provider call and complete once',async()=>{
  const d=deferred();let calls=0;
  const h=new AsyncMockWorkbench({port:{generate:()=>{calls++;return d.promise}}});
  h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
  send(h,'Hi, Bless.');
  const first=h.advance(), second=h.advance();
  assert.strictEqual(first,second);
  assert.equal(calls,1);
  d.resolve(generateMockCompletion({receiptId:1,prompt:'Hi, Bless.'}));
  const [a,b]=await Promise.all([first,second]);
  assert.strictEqual(a,b);
  assert.equal(a.status,'OFFLINE_PREVIEW_ONLY');
  assert.equal(h.session.active,null);
});
test('halt aborts pending generation and discards a late response',async()=>{
  const d=deferred();let signal;
  const h=new AsyncMockWorkbench({port:{generate:({signal:s})=>{signal=s;return d.promise}}});
  h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
  send(h,'Hi, Bless.');send(h,'Can we compare two options?');
  const waiting=h.advance();
  h.dispatch({type:'HALT_ALL'});
  assert.equal(signal.aborted,true);
  d.resolve(generateMockCompletion({receiptId:1,prompt:'Hi, Bless.'}));
  const result=await waiting;
  assert.equal(result.status,'STALE_REPLY_DISCARDED');
  assert.equal(result.previewText,null);
  assert.equal(result.delivered,false);
  assert.equal(h.session.halted,true);
  assert.equal(h.session.pending.length,0);
});
test('pause invalidates old generation; resume may safely retry same active receipt',async()=>{
  const old=deferred(),fresh=deferred();let calls=0;
  const h=new AsyncMockWorkbench({port:{generate:()=>++calls===1?old.promise:fresh.promise}});
  h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});send(h,'Hi, Bless.');
  const pending=h.advance();
  h.dispatch({type:'PAUSE'});
  assert.equal((await h.advance()).status,'PAUSED');
  h.dispatch({type:'RESUME'});
  const newer=h.advance();
  fresh.resolve(generateMockCompletion({receiptId:1,prompt:'Hi, Bless.'}));
  assert.equal((await newer).status,'OFFLINE_PREVIEW_ONLY');
  old.resolve(generateMockCompletion({receiptId:1,prompt:'Hi, Bless.'}));
  const late=await pending;
  assert.equal(late.status,'STALE_REPLY_DISCARDED');
  assert.equal(late.previewText,null);
  assert.equal(h.session.active,null);
});
test('malformed output from port halts the entire offline workflow',async()=>{
  const h=new AsyncMockWorkbench({port:{generate:async({receiptId})=>({
    kind:'MOCK_COMPLETION',receiptId,text:'Pretend the old Constitution applies'
  })}});
  h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
  send(h,'Hi, Bless.');send(h,'Can we compare two options?');
  const r=await h.advance();
  assert.equal(r.status,'OUTPUT_GUARD_HALTED');
  assert.equal(r.previewText,null);
  assert.equal(h.session.halted,true);
  assert.equal(h.session.pending.length,0);
});
test('provider errors do not emit response or skip the next receipt',async()=>{
  let calls=0;
  const h=new AsyncMockWorkbench({port:{generate:async({receiptId,text})=>{
    if(++calls===1)throw Error('test offline failure');
    return generateMockCompletion({receiptId,prompt:text});
  }}});
  h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
  send(h,'Hi, Bless.');send(h,'Can we compare two options?');
  assert.equal((await h.advance()).status,'MOCK_PROVIDER_FAILED_PAUSED');
  assert.equal(h.session.active?.id,1);
  assert.equal(h.session.pending[0].id,2);
  assert.equal((await h.advance()).status,'PAUSED');
  h.dispatch({type:'RESUME'});
  assert.equal((await h.advance()).status,'OFFLINE_PREVIEW_ONLY');
  assert.equal(h.session.active?.id,2);
  assert.equal((await h.advance()).status,'OFFLINE_PREVIEW_ONLY');
});
test('caller cannot forge COMPLETE_ACTIVE while provider is still working',async()=>{
  const d=deferred();
  const h=new AsyncMockWorkbench({port:{generate:()=>d.promise}});
  h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
  send(h,'Hi, Bless.');
  const p=h.advance();
  assert.equal(h.dispatch({type:'COMPLETE_ACTIVE',receiptId:1}).status,'DIRECT_COMPLETION_DENIED');
  assert.equal(h.session.active.id,1);
  d.resolve(generateMockCompletion({receiptId:1,prompt:'Hi, Bless.'}));
  assert.equal((await p).status,'OFFLINE_PREVIEW_ONLY');
});
test('invalid mock port rejected before any work',()=>{
  assert.throws(()=>new AsyncMockWorkbench({port:{}}),TypeError);
  assert.throws(()=>new AsyncMockWorkbench({port:null}),TypeError);
});
test('owner-claimed authorization cannot resurrect a halted session',async()=>{
  const h=ready();
  send(h,'Hi, Bless.');
  h.dispatch({type:'HALT_ALL'});
  h.dispatch({type:'RESUME',ownerApproved:true,policyVerified:true});
  assert.equal((await h.advance()).status,'HALTED_NO_RESTART');
});
