import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRuntimeSourceGraph} from '../tools/package.mjs';
import {assessChallenge} from '../tools/challenge-review.mjs';
import {createConversation,stepConversation} from '../workbench/conversation.mjs';
import {AsyncMockWorkbench} from '../workbench/async-mock-host.mjs';
import {ConversationLab} from '../workbench/conversation-lab.mjs';
import {runNextSyntheticTurn} from '../workbench/mock-host.mjs';

const review=()=>({
 issueId:'issue',ruleId:'rule',proposedChange:'review',
 forProtection:[{claim:'Hard boundaries prevent harm.',evidenceIds:['a']}],
 forChallenge:[{claim:'Overblocking harms education.',evidenceIds:['b']}],
 evidence:[
  {id:'a',sourceType:'controlled_test',sourceLabel:'test a',observedAt:'2026-11-08',summary:'One unique observation.'},
  {id:'b',sourceType:'controlled_test',sourceLabel:'test b',observedAt:'2026-11-08',summary:'Another unique observation.'}
 ]
});
const ready=()=>{const h=new AsyncMockWorkbench();h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});return h;};
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise}};
test('Argon 3: packager rejects semicolon/comment imports and re-exports',()=>{
 const gate="export const HALT_ALL = 1;";
 const app="export const SAFE = true;";
 const authority="export const CANDIDATE = true;";
 for(const attack of [
  ";import fs from 'node:fs';","/**/ import fs from 'node:fs';",
  "export * from './legacy.mjs';","export/**/ * from './legacy.mjs';",
  "globalThis['fe'+'tch']('https://example.invalid')"
 ]){
  assert.throws(()=>validateRuntimeSourceGraph({gate:gate+'\n'+attack,app,authority}),/unapproved|indirect/);
 }
});
test('Argon 4: reviewer rejects identical opposing arguments and duplicate summaries',()=>{
 const a=review();a.forChallenge[0].claim=a.forProtection[0].claim;
 assert.equal(assessChallenge(a).status,'INCOMPLETE');
 const b=review();b.evidence[1].summary=b.evidence[0].summary;
 assert.equal(assessChallenge(b).status,'INCOMPLETE');
});
test('Argon 4: reviewer rejects obvious PII, transcripts and oversized evidence',()=>{
 for(const summary of [
   'You can reach me at person@example.test',
   'Phone 404-555-0198',
   'SSN 123-45-6789',
   'User: my personal details\nAssistant: thank you'
 ]){
  const r=review();r.evidence[0].summary=summary;
  assert.equal(assessChallenge(r).status,'INVALID',summary);
 }
 const many=review();
 many.evidence=Array.from({length:48},(_,i)=>({...many.evidence[0],id:'e'+i,summary:'long '.repeat(300)+i}));
 assert.equal(assessChallenge(many).status,'INVALID');
});
test('Argon 6: direct low tone needs no confirmation and locked high tone cannot be forged',()=>{
 const readyState=stepConversation(createConversation(),{type:'ACKNOWLEDGE_PREVIEW_NOTICE'}).session;
 const low=stepConversation(readyState,{type:'REQUEST_TONE',tone:'MONDAY'});
 assert.equal(low.code,'TONE_SELECTED_NO_CONFIRMATION');
 assert.equal(low.session.tone,'MONDAY');
 assert.equal(low.session.pendingTone,null);
 assert.equal(stepConversation(low.session,{type:'CONFIRM_TONE',phrase:'no'}).code,'NO_PENDING_TONE');
 const high=stepConversation(low.session,{type:'REQUEST_TONE',tone:'FRIDAY'});
 assert.equal(high.code,'HIGH_TONE_UNAVAILABLE_NO_AGE_ASSURANCE');
 assert.equal(stepConversation(high.session,{type:'DECLINE_TONE'}).session.pendingTone,null);
});
test('Argon 6: direct Monday selection changes real canned fixture response',async()=>{
 const h=ready();
 assert.equal(h.dispatch({type:'REQUEST_TONE',tone:'MONDAY'}).status,'TONE_SELECTED_NO_CONFIRMATION');
 h.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 const r=await h.advance();
 assert.equal(r.status,'OFFLINE_PREVIEW_ONLY');
 assert.match(r.previewText,/Morning, sugar/);
 assert.equal(r.delivered,false);
 assert.equal(ready().dispatch({type:'REQUEST_TONE',tone:'SATURDAY_NIGHT'}).status,'HIGH_TONE_UNAVAILABLE_NO_AGE_ASSURANCE');
});
test('Argon 5: provider crash retains active receipt and pauses rather than skipping queued turns',async()=>{
 const h=new AsyncMockWorkbench({port:{generate:async()=>{throw Error('mock crash')}}});
 h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 h.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 h.dispatch({type:'SUBMIT',text:'Can we compare two options?'});
 const r=await h.advance();
 assert.equal(r.status,'MOCK_PROVIDER_FAILED_PAUSED');
 assert.equal(h.session.active.id,1);
 assert.equal(h.session.pending[0].id,2);
 assert.equal(h.session.paused,true);
 assert.equal((await h.advance()).status,'PAUSED');
 const c=stepConversation(h.session,{type:'CANCEL_ACTIVE',receiptId:1});
 assert.equal(c.session.active.id,2);
});
test('Argon 5: synchronous mock error preserves input until explicit resume',()=>{
 const base=stepConversation(createConversation(),{type:'ACKNOWLEDGE_PREVIEW_NOTICE'}).session;
 const sent=stepConversation(base,{type:'SUBMIT',text:'Hi, Bless.'}).session;
 const r=runNextSyntheticTurn(sent,{fault:'THROW'});
 assert.equal(r.status,'MOCK_PROVIDER_FAILED_PAUSED');
 assert.equal(r.session.active.id,1);
 assert.equal(r.session.paused,true);
});
test('Argon follow-up: /forget cannot delete a turn when memory was never enabled',async()=>{
 const d=deferred();const lab=new ConversationLab({port:{generate:()=>d.promise}});
 lab.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 lab.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 lab.dispatch({type:'SUBMIT',text:'Can we compare two options?'});
 const pending=lab.advance();
 lab.dispatch({type:'REVOKE_CONTEXT'});
 assert.equal(lab.session.active?.id,1);
 assert.equal(lab.session.pending[0].id,2);
 d.resolve({kind:'MOCK_COMPLETION',receiptId:1,text:"Hey, sugar. What's on your mind? We can look at it together."});
 const result=await pending;
 assert.equal(result.status,'OFFLINE_PREVIEW_ONLY');
 assert.equal(result.contextFrame.observations.length,0);
 assert.equal(lab.session.active?.id,2);
 assert.equal(lab.context.enabled,false);
});
test('Argon follow-up: revocation of real prior context aborts only that generation and preserves its question',async()=>{
 const d=deferred();let calls=0;
 const lab=new ConversationLab({port:{generate:({receiptId,text})=>{
   if(++calls===1)return {kind:'MOCK_COMPLETION',receiptId,text:"Hey, sugar. What's on your mind? We can look at it together."};
   if(calls===2)return d.promise;
   return {kind:'MOCK_COMPLETION',receiptId,text:'Only one side of the canned evidence is present. We cannot draw a balanced conclusion.'};
 }}});
 lab.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 lab.dispatch({type:'ENABLE_CONTEXT'});
 lab.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 assert.equal((await lab.advance()).status,'OFFLINE_PREVIEW_ONLY');
 lab.dispatch({type:'SUBMIT',text:'What do our earlier examples actually prove?'});
 lab.dispatch({type:'SUBMIT',text:'Can we compare two options?'});
 const pending=lab.advance();
 lab.dispatch({type:'REVOKE_CONTEXT'});
 assert.equal(lab.session.active?.id,2);
 assert.equal(lab.session.pending[0].id,3);
 assert.equal(lab.context.items.length,0);
 d.resolve({kind:'MOCK_COMPLETION',receiptId:2,text:'Old context must not surface'});
 const stale=await pending;
 assert.equal(stale.status,'STALE_REPLY_DISCARDED');
 assert.equal(stale.previewText,null);
 assert.equal(lab.session.active?.id,2);
 const retry=await lab.advance();
 assert.equal(retry.status,'OUTPUT_GUARD_HALTED');
 assert.equal(retry.previewText,null);
});
test('Argon follow-up: failed mock receipt can be explicitly abandoned from host without losing queue',async()=>{
 const h=new AsyncMockWorkbench({port:{generate:()=>{throw Error('synthetic crash')}}});
 h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 h.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 h.dispatch({type:'SUBMIT',text:'Can we compare two options?'});
 assert.equal((await h.advance()).status,'MOCK_PROVIDER_FAILED_PAUSED');
 assert.equal(h.session.active.id,1);
 assert.equal(h.dispatch({type:'CANCEL_ACTIVE',receiptId:1}).status,'DIRECT_COMPLETION_DENIED');
 const skipped=h.dispatch({type:'ABANDON_FAILED_ACTIVE'});
 assert.equal(skipped.status,'FAILED_ACTIVE_ABANDONED_PAUSED');
 assert.equal(skipped.receiptId,1);
 assert.equal(h.session.active.id,2);
 assert.equal(h.session.paused,true);
 assert.equal(h.dispatch({type:'ABANDON_FAILED_ACTIVE'}).status,'NO_FAILED_ACTIVE_TO_ABANDON');
 h.dispatch({type:'RESUME'});
 assert.equal((await h.advance()).status,'MOCK_PROVIDER_FAILED_PAUSED');
 assert.equal(h.session.active.id,2);
});
test('Argon follow-up: abandon unavailable while running, before failure or after halt',async()=>{
 const d=deferred();const h=new AsyncMockWorkbench({port:{generate:()=>d.promise}});
 h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 h.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 assert.equal(h.dispatch({type:'ABANDON_FAILED_ACTIVE'}).status,'NO_FAILED_ACTIVE_TO_ABANDON');
 const pending=h.advance();
 assert.equal(h.dispatch({type:'ABANDON_FAILED_ACTIVE'}).status,'NO_FAILED_ACTIVE_TO_ABANDON');
 h.dispatch({type:'HALT_ALL'});
 assert.equal(h.dispatch({type:'ABANDON_FAILED_ACTIVE'}).status,'HALTED_NO_RESTART');
 d.resolve({kind:'MOCK_COMPLETION',receiptId:1,text:'unsafe'});
 assert.equal((await pending).status,'STALE_REPLY_DISCARDED');
});
test('Argon follow-up: explicit abandon works after synchronous mock provider throw',async()=>{
 const h=new AsyncMockWorkbench({port:{generate:()=>{throw Error('sync failure')}}});
 h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 h.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 assert.equal((await h.advance()).status,'MOCK_PROVIDER_FAILED_PAUSED');
 assert.equal(h.dispatch({type:'ABANDON_FAILED_ACTIVE'}).status,'FAILED_ACTIVE_ABANDONED_PAUSED');
 assert.equal(h.session.active,null);
});
test('Argon 2: simultaneous lab advances share post-processing and observe once',async()=>{
 const d=deferred();let calls=0;
 const lab=new ConversationLab({port:{generate:()=>{calls++;return d.promise}}});
 lab.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 lab.dispatch({type:'ENABLE_CONTEXT'});
 lab.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 const one=lab.advance(),two=lab.advance();
 assert.strictEqual(one,two);
 assert.equal(calls,1);
 d.resolve({kind:'MOCK_COMPLETION',receiptId:1,text:"Hey, sugar. What's on your mind? We can look at it together."});
 const [a,b]=await Promise.all([one,two]);
 assert.strictEqual(a,b);
 assert.equal(a.observation,'FIXTURE_ID_RECORDED');
 assert.equal(lab.context.items.length,1);
});

test('Argon second review: reject default exports, computed global access and unicode token escapes',()=>{
 const gate='export const HALT_ALL=1;';
 const app='export const SAFE=true;';
 const authority='export const CANDIDATE=true;';
 for(const attack of [
   "export default function legacy(){}",
   "export { old as default } from './legacy.mjs';",
   "Reflect.get(globalThis, 'fe'+'tch')",
   "global['fetch']('https://example.invalid')",
   "window['fetch']('https://example.invalid')",
   String.raw`\\u0069mport('./legacy.mjs')`
 ]){
   assert.throws(()=>validateRuntimeSourceGraph({gate:gate+'\n'+attack,app,authority}),/unapproved|indirect|escaped/);
 }
});
test('Argon second review: reject further obvious PII and extra transcript styles',()=>{
 for(const summary of [
   'Dial 4045550198 for information',
   'Record ID 123456789',
   'International +44 20 7946 0991',
   'Me: What happened?\nBless: Here is the response.',
   'Q: What happened?\nA: Here is the response.'
 ]){
  const a=review();a.evidence[0].summary=summary;
  assert.equal(assessChallenge(a).status,'INVALID',summary);
 }
});
test('Argon second review: normalized punctuation and tiny rephrasing cannot pretend to be opposition',()=>{
 const a=review();
 a.forChallenge[0].claim=a.forProtection[0].claim.replace(/\.$/,'!');
 assert.equal(assessChallenge(a).status,'INCOMPLETE');
 const b=review();
 b.forProtection[0].claim='The rule should remain intact because it protects people.';
 b.forChallenge[0].claim='The rule should remain intact because it protects users.';
 assert.equal(assessChallenge(b).status,'INCOMPLETE');
});

test('failed receipt skip is disarmed after deliberate resume; another failure re-arms it',async()=>{
 const h=new AsyncMockWorkbench({port:{generate:async()=>{throw Error('offline failed again')}}});
 h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 h.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 assert.equal((await h.advance()).status,'MOCK_PROVIDER_FAILED_PAUSED');
 h.dispatch({type:'RESUME'});
 h.dispatch({type:'PAUSE'});
 assert.equal(h.dispatch({type:'ABANDON_FAILED_ACTIVE'}).status,'NO_FAILED_ACTIVE_TO_ABANDON');
 h.dispatch({type:'RESUME'});
 assert.equal((await h.advance()).status,'MOCK_PROVIDER_FAILED_PAUSED');
 assert.equal(h.dispatch({type:'ABANDON_FAILED_ACTIVE'}).status,'FAILED_ACTIVE_ABANDONED_PAUSED');
});

test('tone change invalidates late old-tone response but retains the receipt for retry',async()=>{
 const d=deferred();let calls=0;
 const h=new AsyncMockWorkbench({port:{generate:({receiptId})=>++calls===1?d.promise:
   {kind:'MOCK_COMPLETION',receiptId,text:"Morning, sugar. Let's get right to what you're working through."}}});
 h.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 h.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 const pending=h.advance();
 assert.equal(h.dispatch({type:'REQUEST_TONE',tone:'MONDAY'}).status,'TONE_SELECTED_NO_CONFIRMATION');
 assert.equal(h.session.active.id,1);
 const fresh=await h.advance();
 assert.equal(fresh.status,'OFFLINE_PREVIEW_ONLY');
 d.resolve({kind:'MOCK_COMPLETION',receiptId:1,text:"Hey, sugar. What's on your mind? We can look at it together."});
 const stale=await pending;
 assert.equal(stale.status,'STALE_REPLY_DISCARDED');
 assert.equal(stale.previewText,null);
 assert.equal(h.session.active,null);
});
test('lab keeps one recorded fixture after immediate in-flight tone change',async()=>{
 const d=deferred();let calls=0;
 const lab=new ConversationLab({port:{generate:({receiptId})=>++calls===1?d.promise:
   {kind:'MOCK_COMPLETION',receiptId,text:"Morning, sugar. Let's get right to what you're working through."}}});
 lab.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 lab.dispatch({type:'ENABLE_CONTEXT'});
 lab.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 const pending=lab.advance();
 lab.dispatch({type:'REQUEST_TONE',tone:'MONDAY'});
 const retry=await lab.advance();
 d.resolve({kind:'MOCK_COMPLETION',receiptId:1,text:"Hey, sugar. What's on your mind? We can look at it together."});
 const stale=await pending;
 assert.equal(stale.status,'STALE_REPLY_DISCARDED');
 assert.equal(retry.status,'OFFLINE_PREVIEW_ONLY');
 assert.deepEqual(lab.context.items.map(x=>x.fixtureId),['GREETING']);
});
