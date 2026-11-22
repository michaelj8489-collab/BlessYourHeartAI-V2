import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {COMEDY_IDENTITY,CANDIDATE_D_IDENTITY,comedyIdentityGuidance} from '../api/chat.js';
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
 assert.equal(blobSha(chat),'86c41a708e79ac50b3135542635cd60d8e278bfc');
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
 assert.match(chat,/speechTicket:abRequested\?null:ticket\(owner\.id,answer\)/);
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

test('owner lab selects an isolated experiment without changing default Bless prompt',()=>{
 assert.match(CANDIDATE_D_IDENTITY,/THE COMEDY ENGINE/);
 assert.match(CANDIDATE_D_IDENTITY,/CALIBRATION: LEARN THE MOVE/);
 assert.match(CANDIDATE_D_IDENTITY,/Weak:.*keys to the kingdom/);
 assert.match(CANDIDATE_D_IDENTITY,/Better:.*forgotten passwords/);
 assert.match(CANDIDATE_D_IDENTITY,/Signups can indicate interest but DO NOT prove demand/);
 assert.match(CANDIDATE_D_IDENTITY,/Don't casually recommend high-cost borrowing, payday loans or credit-card cash advances/);
 assert.match(CANDIDATE_D_IDENTITY,/Independent INPUT\/OUTPUT review/);
 assert.equal(comedyIdentityGuidance(),comedyIdentityGuidance('baseline'));
 assert.match(comedyIdentityGuidance('candidate_d'),/THE COMEDY ENGINE/);
 assert.doesNotMatch(comedyIdentityGuidance(),/CALIBRATION: LEARN THE MOVE/);
 const ui=read('../src/main.js');
 const page=read('../index.html');
 const config=read('../api/config.js');
 assert.match(page,/id="abLab"/);
 assert.match(page,/id="abBaselineResult"/);
 assert.match(page,/id="abCandidateResult"/);
 assert.match(ui,/st\.config\?\.abTestEnabled!==true/);
 assert.match(ui,/answer\?\.reviewed!==true/);
 assert.match(ui,/renderReplyText\(target,answer\.text\)/);
 assert.match(ui,/testVariant:'candidate_d'/);
 assert.doesNotMatch(ui,/\.innerHTML\s*=/);
 assert.match(config,/abTestEnabled:process\.env\.BLESS_AB_TEST_ENABLED==='true'/);
});
