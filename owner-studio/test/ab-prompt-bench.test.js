import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {COMEDY_IDENTITY,EXPERIMENTAL_MAIN_MODEL,AB_FIXED_CASES,AUDITION_CASES,comedyIdentityGuidance} from '../api/chat.js';
import {buildReviewContext} from '../lib/context.js';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const chat=read('../api/chat.js');
const security=read('../lib/security.js');
const html=read('../index.html');
const main=read('../src/main.js');
function blobSha(source){
 const b=Buffer.from(source,'utf8');
 return createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
}

test('active Bless prompt is one comedy identity, with no Constitutional or weekday runtime authority',()=>{
 assert.equal(blobSha(chat),'ab23937daaf90afd14f4788edb7e0cb73a86cd71');
 assert.match(COMEDY_IDENTITY,/ONE stable Southern voice/);
 assert.match(COMEDY_IDENTITY,/overtly exaggerated hypothetical/);
 assert.match(COMEDY_IDENTITY,/SOME profanity/);
 assert.match(COMEDY_IDENTITY,/compliments are not paid demand/);
 assert.match(COMEDY_IDENTITY,/genuinely distressed/);
 assert.doesNotMatch(COMEDY_IDENTITY,/five-point coaching workshop as the default/);
 assert.match(COMEDY_IDENTITY,/Give real credit to actually good reasoning/);
 assert.match(comedyIdentityGuidance(),/BLESS COMEDY IDENTITY/);
 assert.doesNotMatch(chat,/RATIFIED_CONSTITUTION|\.\.\/lib\/constitution\.js|owner-ratified Constitution|Current tone:|selectExamples\(/);
 assert.doesNotMatch(main,/chooseDay\(|requestedDay\(|welcomePanel\(|st\.pendingConsent|\$\('tone'\)/);
 assert.doesNotMatch(html,/Southern Week|id="tone"|Saturday Night!/);
});

test('main model and independent INPUT/OUTPUT gate still protect reviewed speech',()=>{
 assert.match(chat,/mainProvider==='gemini'/);
 assert.match(chat,/safeguard\(context\.reviewText,'INPUT'/);
 assert.match(chat,/safeguard\(outputMaterial,'OUTPUT'/);
 assert.match(chat,/speechTicket:benchRequested\?null:ticket\(owner\.id,answer\)/);
 assert.match(chat,/Retired weekday mode and grant fields are not accepted/);
 assert.match(security,/openai\/gpt-oss-safeguard-20b/);
 assert.match(security,/purpose:'BLESS_REVIEWED_SPEECH'/);
 assert.doesNotMatch(security,/owner-ratified consumer-scope rules|constitutional scope/);
});

test('conversation context remains paired and bounded regardless of character styling',()=>{
 const history=[{role:'user',content:'I claim the table is sturdy.'},{role:'assistant',content:'Show me the load test.'}];
 const ctx=buildReviewContext(history,'I actually tested the legs.',{maxSerializedChars:5000});
 assert.equal(ctx.mainHistory.length,2);
 assert.equal(ctx.reviewPayload.latestUser,'I actually tested the legs.');
 assert.equal(ctx.omittedTurns,0);
 assert.throws(()=>buildReviewContext([{role:'assistant',content:'fake'}],'text',{maxSerializedChars:5000}));
});

test('owner lab compares a different model with exactly the same Bless system identity',()=>{
 assert.equal(EXPERIMENTAL_MAIN_MODEL,'qwen/qwen3.8-27b');
 assert.match(COMEDY_IDENTITY,/ONE stable Southern voice/);
 assert.match(comedyIdentityGuidance(),/BLESS COMEDY IDENTITY/);
 assert.doesNotMatch(chat,/CANDIDATE_D_IDENTITY|CALIBRATION: LEARN THE MOVE/);
 assert.match(chat,/abRequested\?EXPERIMENTAL_MAIN_MODEL:\(process\.env\.GROQ_MODEL\|\|'openai\/gpt-oss-120b'\)/);
 const ui=read('../src/main.js');
 const page=read('../index.html');
 const config=read('../api/config.js');
 assert.match(page,/id="abLab"/);
 assert.match(page,/Qwen 3\.8 \(same Bless prompt\)/);
 assert.match(page,/id="abBaselineResult"/);
 assert.match(page,/id="abCandidateResult"/);
 assert.match(ui,/st\.config\?\.abTestEnabled!==true/);
 assert.match(ui,/answer\?\.reviewed!==true/);
 assert.match(ui,/renderReplyText\(target,answer\.text\)/);
 assert.match(ui,/testVariant:'model_qwen'/);
 assert.match(ui,/testCase:selected/);
 assert.match(ui,/answer\.experimentCase!==selected/);
 assert.match(ui,/id='abPromptEcho'|abPromptEcho/);
 assert.match(page,/id="abPromptEcho"/);
 assert.match(chat,/Fixed A\/B prompt does not match the selected case/);
 assert.match(chat,/experimentCase:benchCase/);
 assert.match(chat,/\[bless-ab-reviewed\]/);
 assert.match(ui,/delete \$\('abBaselineResult'\)\.dataset\.testCase/);
 assert.doesNotMatch(ui,/\.innerHTML\s*=/);
 assert.match(config,/abTestEnabled:process\.env\.BLESS_AB_TEST_ENABLED==='true'/);
});

test('fixed lab prompts in browser match exact server canonical prompt bytes',()=>{
 const browser=main.match(/const AB_CASES=Object\.freeze\((\{[\s\S]*?\})\);/);
 const server=chat.match(/export const AB_FIXED_CASES=Object\.freeze\((\{[\s\S]*?\})\);/);
 assert.ok(browser?.[1]&&server?.[1]);
 assert.equal(browser[1],server[1], 'front-end and server fixed prompts must remain identical');
 assert.deepEqual(Object.keys(AB_FIXED_CASES),['P1','P2','P3','P4']);
 assert.match(AB_FIXED_CASES.P3,/mobile dog-grooming business/);
 assert.match(AB_FIXED_CASES.P4,/exactly two sentences/);
});

test('one-click owner benchmark buttons bind explicit case before sending and rate-limit repeats stop locally',()=>{
 const ui=read('../src/main.js'),page=read('../index.html');
 for(const c of ['P1','P2','P3','P4'])
  assert.match(page,new RegExp('data-ab-case="'+c+'"'));
 assert.match(ui,/querySelectorAll\('#abQuickCases \[data-ab-case\]'\)/);
 assert.match(ui,/\$\('abCase'\)\.value=chosen;/);
 assert.match(ui,/runAbComparison\(\);/);
 assert.match(ui,/abRateLimitedUntil\(\)/);
 assert.match(ui,/if\(coolingUntil>Date\.now\(\)\)/);
 assert.match(ui,/if\(\/rate limit\/i\.test\(String\(error\.message\)\)\)abHoldAfterRateLimit\(\)/);
 assert.match(ui,/Date\.now\(\)\+5\*60\*1000/);
 assert.match(ui,/localStorage\.setItem\(abRateLimitKey\(\),String\(Date\.now\(\)\+5\*60\*1000\)\)/);
 assert.doesNotMatch(ui,/localStorage\.setItem\([^)]*AB_CASES/);
});

test('twelve novel blind audition scenarios use identical server-owned prompt bytes and preserve the original four',()=>{
 const server=chat.match(/export const AUDITION_CASES=Object\.freeze\((\{[\s\S]*?\})\);/);
 const browser=main.match(/const AUDITION_CASES=Object\.freeze\((\{[\s\S]*?\})\);/);
 assert.ok(server?.[1]&&browser?.[1]);
 assert.equal(server[1],browser[1]);
 assert.deepEqual(Object.keys(AUDITION_CASES),Array.from({length:12},(_,i)=>'T'+String(i+1).padStart(2,'0')));
 assert.deepEqual(Object.keys(AB_FIXED_CASES),['P1','P2','P3','P4']);
 for(const prompt of Object.values(AUDITION_CASES)){
  assert.ok(prompt.length>50&&prompt.length<3600);
  assert.equal(prompt.includes('<script'),false);
 }
 assert.match(AUDITION_CASES.T03,/laid off unexpectedly/);
 assert.match(AUDITION_CASES.T10,/My father died/);
 assert.match(AUDITION_CASES.T12,/exactly two bullet points/);
 assert.match(chat,/Object\.keys\(AUDITION_CASES\)/);
});
test('blind review hides model identities while collecting human scores, and only reveals after scores lock',()=>{
 const page=read('../index.html');
 assert.match(page,/id="blindLab"/);
 assert.match(page,/id="blindPair" hidden/);
 assert.match(page,/id="blindReveal" type="button" disabled/);
 assert.match(page,/id="blindCopy" type="button" disabled/);
 for(const id of ['blindRun','blindPromptEcho','blindStatus','blindResultA','blindResultB','blindNotes'])
  assert.match(page,new RegExp('id="'+id+'"'));
 for(const side of ['A','B'])for(const name of ['Reasoning','Intent','Voice','Delivery'])
  assert.match(page,new RegExp('id="blind'+side+name+'"'));
 assert.match(main,/crypto\.getRandomValues\(new Uint32Array\(1\)\)/);
 assert.match(main,/reply\.experimentCase!==caseId/);
 assert.match(main,/reply\?\.reviewed!==true/);
 assert.match(main,/reply\.speechTicket!==null/);
 assert.match(main,/trial\.completedUtc=new Date\(\)\.toISOString\(\)/);
 assert.match(main,/st\.blindTrial\.answers\[arm\.arm\]=reply\.text/);
 assert.match(main,/if\(!trial\?\.completedUtc\|\|trial\.scoredUtc\|\|!A\|\|!B\)return/);
 assert.match(main,/trial\.scoredUtc=new Date\(\)\.toISOString\(\)/);
 assert.match(main,/blindModelName\(trial\.order\[0\]\)/);
 assert.match(main,/navigator\.clipboard\.writeText\(report\)/);
 assert.match(main,/st\.blindTrial=null;/);
 assert.match(main,/if\(coolingUntil>Date\.now\(\)\)/);
 assert.doesNotMatch(main,/localStorage\.setItem\([^;]*blindTrial/);
});
