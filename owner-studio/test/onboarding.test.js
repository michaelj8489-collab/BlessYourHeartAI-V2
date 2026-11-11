import test from 'node:test';
import assert from 'node:assert/strict';
import {FIRST_WELCOME,RETURN_WELCOME,welcomeScript,welcomeDisplay,WELCOME_AUDIO_REFERENCE,requestedDay,consentReply,isDownshift} from '../lib/onboarding.js';
import {readFileSync} from 'node:fs';
import {highTonesEnabled,consentStart,consentAdvance,validConsentGrant} from '../lib/consent.js';
import {selectedMode} from '../lib/security.js';
const sid='123e4567-e89b-42d3-a456-426614174000',otherSid='123e4567-e89b-42d3-a456-426614174001',uid='test-owner-id';
function withTestGates(run){
 const vars=['HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED','SPEECH_SIGNING_SECRET'];
 const orig=vars.map(k=>process.env[k]);
 try{
  process.env.HIGH_TONES_ENABLED='true';
  process.env.HIGH_TONES_REVIEW_APPROVED='true';
  process.env.AGE_ASSURANCE_VERIFIED='true';
  process.env.SPEECH_SIGNING_SECRET='test-secret-'+'z'.repeat(60);
  return run();
 }finally{vars.forEach((k,i)=>orig[i]===undefined?delete process.env[k]:process.env[k]=orig[i]);}
}
test('approved owner welcomes are exact fixed texts, tags and voice reference identifiers',()=>{
 assert.equal(welcomeScript('first'),FIRST_WELCOME);
 assert.equal(welcomeScript('return'),RETURN_WELCOME);
 assert.equal(welcomeScript('garbage'),null);
 assert.ok(FIRST_WELCOME.startsWith('[cheerful] Oh, well hey there, hon!'));
 assert.ok(FIRST_WELCOME.includes('Baby, bring the receipts.'));
 assert.ok(FIRST_WELCOME.includes('the robe is already startin'));
 assert.ok(FIRST_WELCOME.includes('the choir director after the Christmas Cantata?'));
 assert.ok(FIRST_WELCOME.includes("[firm] My standards ain't goin' NOWHERE"));
 assert.ok(FIRST_WELCOME.includes('check your pride at the door'));
 assert.ok(FIRST_WELCOME.includes('let you die on the worst hill imaginable??'));
 assert.ok(!FIRST_WELCOME.includes('check your dignity at the door'));
 assert.ok(!FIRST_WELCOME.includes('[Firm]'));
 assert.ok(RETURN_WELCOME.startsWith('[happy] Well, welcome back, hon!'));
 assert.ok(RETURN_WELCOME.endsWith("[excited] Pick your day, hon, and let's get right into what we're workin' on!"));
 assert.equal(WELCOME_AUDIO_REFERENCE.model,'eleven_v4');
 assert.equal(WELCOME_AUDIO_REFERENCE.firstSha256,'b37b512a0a1bb268783b899d2895ad7932ff88611588de0ce8a583f8bb01efe7');
 assert.equal(WELCOME_AUDIO_REFERENCE.returningSha256,'d2f08d6bff64a5bc070b03e3fa6c27ba8ba94603c810fd25ad997c3cea4cc004');
 assert.ok(welcomeDisplay('first').includes('\n\nSunday:'));
 assert.ok(!welcomeDisplay('first').includes('[cheerful]'));
 assert.ok(!welcomeDisplay('return').includes('[happy]'));
});
test('elevated modes remain fail closed without every explicitly reviewed prerequisite',()=>{
 const vars=['HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED'];
 const orig=vars.map(k=>process.env[k]);
 try{
  process.env.HIGH_TONES_ENABLED='true';delete process.env.HIGH_TONES_REVIEW_APPROVED;process.env.AGE_ASSURANCE_VERIFIED='true';
  assert.equal(highTonesEnabled(),false);
  assert.equal(selectedMode('FRIDAY'),null);
  assert.equal(selectedMode('SATURDAY_NIGHT'),null);
  assert.equal(consentStart(uid,sid,'FRIDAY'),null);
  assert.equal(selectedMode('WEDNESDAY'),'WEDNESDAY');
 }finally{vars.forEach((k,i)=>orig[i]===undefined?delete process.env[k]:process.env[k]=orig[i]);}
});
test('Friday requires a prior signed challenge followed by an explicit later confirmation',()=>{
 withTestGates(()=>{
  assert.equal(highTonesEnabled(),true);
  assert.equal(selectedMode('FRIDAY'),'FRIDAY');
  const first=consentStart(uid,sid,'FRIDAY');
  assert.equal(first.stage,1);
  assert.equal(validConsentGrant(first.challenge,uid,sid,'FRIDAY'),false);
  assert.equal(consentAdvance(uid,sid,'FRIDAY',first.challenge,'FULL SEND'),null);
  assert.equal(consentAdvance(uid,sid,'FRIDAY',first.challenge,'YES_I_HAVE_BEEN_WARNED'),null);
  assert.equal(consentAdvance('other-owner',sid,'FRIDAY',first.challenge,'YES'),null);
  assert.equal(consentAdvance(uid,otherSid,'FRIDAY',first.challenge,'YES'),null);
  const done=consentAdvance(uid,sid,'FRIDAY',first.challenge,'YES');
  assert.equal(done.stage,'granted');
  assert.equal(validConsentGrant(done.grant,uid,sid,'FRIDAY'),true);
  assert.equal(validConsentGrant(done.grant,uid,sid,'SATURDAY_NIGHT'),false);
  assert.equal(validConsentGrant(done.grant,uid,otherSid,'FRIDAY'),false);
  assert.equal(validConsentGrant(done.grant,'other-owner',sid,'FRIDAY'),false);
  assert.equal(validConsentGrant(done.grant.slice(0,-1)+'x',uid,sid,'FRIDAY'),false);
 });
});
test('Saturday cannot activate with one reply, pre-answer, or another mode grant',()=>{
 withTestGates(()=>{
  const first=consentStart(uid,sid,'SATURDAY_NIGHT');
  assert.equal(first.stage,1);
  assert.equal(validConsentGrant(first.challenge,uid,sid,'SATURDAY_NIGHT'),false);
  assert.equal(consentAdvance(uid,sid,'SATURDAY_NIGHT',first.challenge,'YES. I HAVE BEEN WARNED.'),null);
  const second=consentAdvance(uid,sid,'SATURDAY_NIGHT',first.challenge,'YES');
  assert.equal(second.stage,2);
  assert.ok(second.prompt.includes('You SURE'));
  assert.equal(validConsentGrant(second.challenge,uid,sid,'SATURDAY_NIGHT'),false);
  assert.equal(consentAdvance(uid,sid,'SATURDAY_NIGHT',first.challenge,'YES_I_HAVE_BEEN_WARNED'),null);
  assert.equal(consentAdvance(uid,sid,'SATURDAY_NIGHT',second.challenge,'YES'),null);
  const done=consentAdvance(uid,sid,'SATURDAY_NIGHT',second.challenge,'YES_I_HAVE_BEEN_WARNED');
  assert.equal(done.stage,'granted');
  assert.equal(validConsentGrant(done.grant,uid,sid,'SATURDAY_NIGHT'),true);
  assert.equal(validConsentGrant(done.grant,uid,sid,'FRIDAY'),false);
 });
});

test('typed Southern Week names and skip are accepted without accepting pre-answers',()=>{
 assert.equal(requestedDay('Sunday'),'SUNDAY');
 assert.equal(requestedDay('Switch me to Monday!'),'MONDAY');
 assert.equal(requestedDay('Wednesday'),'WEDNESDAY');
 assert.equal(requestedDay('Friday Night'),'FRIDAY');
 assert.equal(requestedDay('Saturday Night!'),'SATURDAY_NIGHT');
 assert.equal(requestedDay('skip'),'WEDNESDAY');
 assert.equal(requestedDay('Saturday Night, I am sure and I have been warned'),null);
 assert.equal(requestedDay('Full send!'),null);
 assert.equal(requestedDay('__proto__'),null);
 assert.equal(consentReply('yes',1),true);
 assert.equal(consentReply('yes yes I am sure',1),false);
 assert.equal(consentReply('YES. I HAVE BEEN WARNED.',2),true);
 assert.equal(consentReply('yes',2),false);
});

test('downgrades are identified across all five canonical Southern Week modes',()=>{
 const modes=['SUNDAY','MONDAY','WEDNESDAY','FRIDAY','SATURDAY_NIGHT'];
 for(let i=0;i<modes.length;i++){
  for(let j=0;j<modes.length;j++)
   assert.equal(isDownshift(modes[i],modes[j]),j<i,modes[i]+' -> '+modes[j]);
 }
 assert.equal(isDownshift(null,'SUNDAY'),false);
 assert.equal(isDownshift('HACKED','FRIDAY'),false);
 assert.equal(isDownshift('FRIDAY','HACKED'),false);
});
test('client wiring stops stale output and clears cached grants on downshift/revoke',()=>{
 // Source-wiring smoke test: dynamic browser cancellation still needs live E2E review.
 const client=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const choose=client.slice(client.indexOf('async function chooseDay(mode){'),client.indexOf('async function confirmPending(){'));
 const revoke=client.slice(client.indexOf('function revokeElevated(){'),client.indexOf('function completeDay('));
 assert.match(choose,/if\(session\.mode!==mode\|\|st\.pendingConsent\)stop\(\)/);
 assert.match(choose,/const downshift=isDownshift\(session\.mode,mode\)/);
 assert.match(choose,/if\(downshift\|\|leaveElevated\|\|cancelChallenge\)\{\s*delete st\.consentGrants\[session\.id\];\s*session\.consentGrant=null;/);
 assert.match(choose,/void revokeServer\(session\.id\)/);
 assert.match(choose,/if\(!await revokeServer\(session\.id\)\)return;/);
 assert.ok(choose.indexOf('delete st.consentGrants[session.id]')<choose.indexOf('const existing=st.consentGrants[session.id]'));
 assert.match(revoke,/stop\(\);\s*delete st\.consentGrants\[active\.id\]/);
 assert.match(revoke,/const safeMode=isElevated\(active\.mode\)\?'WEDNESDAY':\(active\.mode\|\|'WEDNESDAY'\)/);
 assert.match(revoke,/if\(await revokeServer\(active\.id\)\)/);
 assert.match(client,/consentGrant:session\?\.consentGrant\|\|null/);
 assert.ok(choose.includes("st.revocationPending.has(session.id)"));
 const send=client.slice(client.indexOf('async function send(){'),client.indexOf('async function playAudio(payload){'));
 assert.ok(send.indexOf('stop roasting me')<send.indexOf('if(st.pendingConsent){'),
  'Immediate withdrawal must be checked before pending confirmation');
});
