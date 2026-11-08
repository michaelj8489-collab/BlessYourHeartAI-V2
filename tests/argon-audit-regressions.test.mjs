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
test('Argon 6: declining tone clears pending consent immediately',()=>{
 let s=stepConversation(createConversation(),{type:'ACKNOWLEDGE_PREVIEW_NOTICE'}).session;
 s=stepConversation(s,{type:'REQUEST_TONE',tone:'MONDAY'}).session;
 assert.equal(stepConversation(s,{type:'CONFIRM_TONE',phrase:'no'}).session.pendingTone,null);
 assert.equal(stepConversation(s,{type:'DECLINE_TONE'}).session.pendingTone,null);
});
test('Argon 6: tone changes actual mock preview, while high intensity remains locked',async()=>{
 const h=ready();
 h.dispatch({type:'REQUEST_TONE',tone:'MONDAY'});
 h.dispatch({type:'CONFIRM_TONE',phrase:'I choose this tone.'});
 h.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 const r=await h.advance();
 assert.equal(r.status,'OFFLINE_PREVIEW_ONLY');
 assert.match(r.previewText,/Morning, sugar/);
 assert.equal(r.delivered,false);
 const bad=ready();assert.equal(bad.dispatch({type:'REQUEST_TONE',tone:'FRIDAY'}).status,'HIGH_TONE_UNAVAILABLE_NO_AGE_ASSURANCE');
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
test('Argon 2: memory revocation cancels active inflight turn and promotes FIFO',async()=>{
 const d=deferred();const lab=new ConversationLab({port:{generate:()=>d.promise}});
 lab.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
 lab.dispatch({type:'ENABLE_CONTEXT'});
 lab.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
 lab.dispatch({type:'SUBMIT',text:'Can we compare two options?'});
 const pending=lab.advance();
 lab.dispatch({type:'REVOKE_CONTEXT'});
 assert.equal(lab.session.active?.id,2);
 assert.equal(lab.session.pending.length,0);
 d.resolve({kind:'MOCK_COMPLETION',receiptId:1,text:'Old context'});
 const old=await pending;
 assert.equal(old.status,'STALE_REPLY_DISCARDED');
 assert.equal(old.previewText,null);
 assert.equal(lab.context.enabled,false);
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
