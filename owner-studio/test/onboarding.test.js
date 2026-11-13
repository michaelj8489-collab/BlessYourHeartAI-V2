import test from 'node:test';
import assert from 'node:assert/strict';
import {FIRST_WELCOME,RETURN_WELCOME,welcomeScript,welcomeDisplay,WELCOME_AUDIO_REFERENCE,requestedDay,consentReply,isDownshift} from '../lib/onboarding.js';
import {readFileSync} from 'node:fs';
import {highTonesEnabled} from '../lib/consent.js';
import {selectedMode} from '../lib/security.js';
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
 const originals=vars.map(k=>process.env[k]);
 try{
  process.env.HIGH_TONES_ENABLED='true';
  delete process.env.HIGH_TONES_REVIEW_APPROVED;
  process.env.AGE_ASSURANCE_VERIFIED='true';
  assert.equal(highTonesEnabled(),false);
  assert.equal(selectedMode('FRIDAY'),null);
  assert.equal(selectedMode('SATURDAY_NIGHT'),null);
  assert.equal(selectedMode('WEDNESDAY'),'WEDNESDAY');
 }finally{vars.forEach((k,i)=>originals[i]===undefined?delete process.env[k]:process.env[k]=originals[i]);}
});
test('Friday and Saturday require different database-backed server stages',()=>{
 const sql=readFileSync(new URL('../sql/owner_consents.sql',import.meta.url),'utf8');
 assert.ok(sql.includes("p_mode='SATURDAY_NIGHT'"));
 assert.ok(sql.includes("v_state.stage='ask1'"));
 assert.ok(sql.includes("v_state.stage='ask2'"));
 assert.ok(sql.includes("p_answer<>'YES_I_HAVE_BEEN_WARNED'"));
 assert.ok(sql.includes('FOR UPDATE'));
 assert.ok(sql.includes("challenge_hash=null"));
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
 assert.match(revoke,/stop\(\);(?:st\.recoverableTurn=null;\$\('prompt'\)\.value='';)?\s*delete st\.consentGrants\[active\.id\]/);
 assert.match(revoke,/const safeMode=isElevated\(active\.mode\)\?'WEDNESDAY':\(active\.mode\|\|'WEDNESDAY'\)/);
 assert.match(revoke,/if\(await revokeServer\(active\.id\)\)/);
 assert.match(client,/consentGrant:session\?\.consentGrant\|\|null/);
 assert.ok(choose.includes("st.revocationPending.has(session.id)"));
 const send=client.slice(client.indexOf('async function send(){'),client.indexOf('async function playAudio(payload){'));
 assert.ok(send.indexOf('stop roasting me')<send.indexOf('if(st.pendingConsent){'),
  'Immediate withdrawal must be checked before pending confirmation');
});
