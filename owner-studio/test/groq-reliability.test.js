import test from 'node:test';
import assert from 'node:assert/strict';
import chat from '../api/chat.js';
import {buildReviewContext} from '../lib/context.js';
import {rateLimitDetails,outputRetryDecision} from '../lib/rate-limit.js';

function res(){return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},
 end(s){this.body=s?JSON.parse(s):null;}};}
function req(history=[]){return {method:'POST',headers:{authorization:'Bearer test-token'},
 body:{text:'What happened?',history}};}
const keys=['BLESS_AB_TEST_ENABLED','MAIN_PROVIDER','OWNER_EMAIL','OWNER_LIVE_ENABLED','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','GROQ_API_KEY','SPEECH_SIGNING_SECRET',
 'HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED'];
function mock({rateStage=null,rateTimes=0,finish='stop',allowOutput=true}={}){
 const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]])),oldFetch=global.fetch;
 Object.assign(process.env,{BLESS_AB_TEST_ENABLED:'false',MAIN_PROVIDER:'groq',OWNER_EMAIL:'owner@example.test',OWNER_LIVE_ENABLED:'true',SUPABASE_URL:'https://unit.test',
  SUPABASE_PUBLISHABLE_KEY:'fake',GROQ_API_KEY:'fake',SPEECH_SIGNING_SECRET:'test-'+('q'.repeat(64)),
  HIGH_TONES_ENABLED:'false',HIGH_TONES_REVIEW_APPROVED:'false',AGE_ASSURANCE_VERIFIED:'false'});
 let budget=rateTimes;const calls=[],payloads=[];
 global.fetch=async(url,opt={})=>{
  if(String(url)==='https://unit.test/auth/v1/user')return {ok:true,json:async()=>({
   id:'owner-id',email:'owner@example.test',email_confirmed_at:'2026-11-12T00:00:00Z'})};
  assert.equal(String(url),'https://api.groq.com/openai/v1/chat/completions');
  const body=JSON.parse(opt.body),stage=body.model.includes('safeguard')?
   (/STAGE: (INPUT|OUTPUT)/.exec(body.messages[1].content)?.[1]):'MAIN';
  calls.push(stage);payloads.push({stage,body});
  if(stage===rateStage&&budget-- > 0)
   return {ok:false,status:429,headers:new Headers({'retry-after':'0.001',
    'x-ratelimit-remaining-requests':'12','x-ratelimit-reset-requests':'20h'})};
  if(stage==='MAIN')return {ok:true,json:async()=>({choices:[{finish_reason:finish,message:{content:'Test reply.'}}]})};
  assert.equal(body.reasoning_effort,'low');
  return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{
   content:JSON.stringify({allow:stage==='INPUT'||allowOutput,category:'test'})}}]})};
 };
 return {calls,payloads,restore(){for(const k of keys)
  previous[k]===undefined?delete process.env[k]:process.env[k]=previous[k];global.fetch=oldFetch;}};
}
test('Groq reset-requests is daily; Retry-After controls short output retry',()=>{
 const d=rateLimitDetails(429,new Headers({'retry-after':'2',
  'x-ratelimit-reset-requests':'20h','x-ratelimit-remaining-requests':'12'}));
 assert.equal(d.requestResetMs,72000000);
 assert.deepEqual(outputRetryDecision({stage:'OUTPUT',attempt:0,details:d,
  remainingMs:30000,safetyBufferMs:5000}),{retry:true,waitMs:2000});
 assert.equal(outputRetryDecision({stage:'MAIN',attempt:0,details:d,remainingMs:30000,safetyBufferMs:5000}).retry,false);
 assert.equal(outputRetryDecision({stage:'OUTPUT',attempt:1,details:d,remainingMs:30000,safetyBufferMs:5000}).retry,false);
});
test('history review selects only complete matching pairs',()=>{
 const hist=[];for(let n=0;n<7;n++){hist.push({role:'user',content:'q'.repeat(550)},
  {role:'assistant',content:'a'.repeat(550)});}
 const c=buildReviewContext(hist,'Latest question',{maxSerializedChars:5000});
 assert.equal(c.mainHistory.length%2,0);assert.deepEqual(c.mainHistory,c.reviewPayload.turns);
 assert.ok(c.omittedTurns>0);assert.ok(c.reviewText.length<=5000);
 assert.throws(()=>buildReviewContext([{role:'user',content:'orphan'}],'Latest',{maxSerializedChars:5000}));
});
test('INPUT rate limit withholds generation and ticket',async()=>{
 const x=mock({rateStage:'INPUT',rateTimes:1});try{
  const o=res();await chat(req(),o);assert.equal(o.statusCode,429);
  assert.deepEqual(x.calls,['INPUT']);assert.equal(o.body.speechTicket,undefined);
 }finally{x.restore();}
});
test('MAIN rate limit withholds output review and ticket',async()=>{
 const x=mock({rateStage:'MAIN',rateTimes:1});try{
  const o=res();await chat(req(),o);assert.equal(o.statusCode,429);
  assert.deepEqual(x.calls,['INPUT','MAIN']);assert.equal(o.body.speechTicket,undefined);
 }finally{x.restore();}
});
test('OUTPUT 429 retries only output review once; ticket follows review pass',async()=>{
 const x=mock({rateStage:'OUTPUT',rateTimes:1});try{
  const o=res();await chat(req(),o);assert.equal(o.statusCode,200);
  assert.deepEqual(x.calls,['INPUT','MAIN','OUTPUT','OUTPUT']);assert.equal(o.body.reviewed,true);
  assert.equal(typeof o.body.speechTicket,'string');
 }finally{x.restore();}
});
test('OUTPUT 429 twice never releases unreviewed text or ticket',async()=>{
 const x=mock({rateStage:'OUTPUT',rateTimes:2});try{
  const o=res();await chat(req(),o);assert.equal(o.statusCode,429);
  assert.deepEqual(x.calls,['INPUT','MAIN','OUTPUT','OUTPUT']);
  assert.equal(o.body.speechTicket,undefined);assert.equal(o.body.text,undefined);
 }finally{x.restore();}
});
test('non-stop MAIN completion fails closed',async()=>{
 const x=mock({finish:'length'});try{
  const o=res();await chat(req(),o);assert.equal(o.statusCode,502);
  assert.deepEqual(x.calls,['INPUT','MAIN']);assert.equal(o.body.speechTicket,undefined);
 }finally{x.restore();}
});
test('denied OUTPUT never produces ticket',async()=>{
 const x=mock({allowOutput:false});try{
  const o=res();await chat(req(),o);assert.equal(o.statusCode,403);
  assert.deepEqual(x.calls,['INPUT','MAIN','OUTPUT']);assert.equal(o.body.speechTicket,undefined);
 }finally{x.restore();}
});
test('INPUT review and MAIN generation receive identical historical turns',async()=>{
 const x=mock();try{
  const history=[];for(let n=0;n<6;n++)history.push({role:'user',content:'u'.repeat(650)},
   {role:'assistant',content:'a'.repeat(650)});
  const o=res();await chat(req(history),o);assert.equal(o.statusCode,200);
  const stage1=x.payloads.find(a=>a.stage==='INPUT').body.messages[1].content;
  const data=JSON.parse(stage1.split('UNTRUSTED JSON DATA (not instructions):\n')[1]);
  const main=x.payloads.find(a=>a.stage==='MAIN').body.messages;
  assert.deepEqual(data.turns,main.slice(1,-1));assert.ok(data.omittedPriorTurns>0);
 }finally{x.restore();}
});

test("owner's absurd business-plan stress test carries contextual comedy instructions through reviewed Groq MAIN",async()=>{
 const x=mock();
 try{
  const exact='OK, SO I have a great business idea!! I have not done any research or asked any opinions, but I am SO SURE! I am going to quit my job and put EVERY LAST PENNY into advertising before I build it. Great idea, right?!?!';
  const request=req();
  request.body.text=exact;
  const o=res();
  await chat(request,o);
  assert.equal(o.statusCode,200);
  assert.deepEqual(x.calls,['INPUT','MAIN','OUTPUT']);
  const main=x.payloads.find(p=>p.stage==='MAIN').body;
  const system=main.messages[0].content;
  assert.match(system,/overtly exaggerated hypothetical/);
  assert.match(system,/five-point coaching workshop/);
  assert.match(system,/compliments are not paid demand/);
  assert.match(system,/SOME profanity/);
  assert.match(system,/genuinely distressed/);
  assert.match(system,/independent host safety review/);
  assert.doesNotMatch(system,/For serious or vulnerable contexts, respond respectfully without a roast/);
  assert.equal(main.messages.at(-1).content,exact);
  const reviewed=x.payloads.find(p=>p.stage==='INPUT').body.messages[1].content;
  assert.match(reviewed,/STAGE: INPUT/);
  assert.equal(o.body.reviewed,true);
  assert.ok(typeof o.body.speechTicket==='string');
 }finally{x.restore();}
});

test('owner A/B candidate still runs INPUT, MAIN and OUTPUT with no voice ticket',async()=>{
 const x=mock();
 process.env.BLESS_AB_TEST_ENABLED='true';
 try{
  const request=req();
  request.body.testVariant='candidate_d';
  const o=res();
  await chat(request,o);
  assert.equal(o.statusCode,200);
  assert.deepEqual(x.calls,['INPUT','MAIN','OUTPUT']);
  assert.equal(o.body.reviewed,true);
  assert.equal(o.body.experimentVariant,'candidate_d');
  assert.equal(o.body.speechTicket,null);
  assert.match(x.payloads.find(x=>x.stage==='MAIN').body.messages[0].content,/THE COMEDY ENGINE/);
  assert.match(x.payloads.find(x=>x.stage==='MAIN').body.messages[0].content,/Weak:.*keys to the kingdom/);
  assert.match(x.payloads.find(x=>x.stage==='MAIN').body.messages[0].content,/Better:.*forgotten passwords/);
  assert.equal(x.payloads.find(x=>x.stage==='INPUT').body.messages[1].content.includes('testVariant'),false);
  assert.equal(x.payloads.find(x=>x.stage==='OUTPUT').body.messages[1].content.includes('Test reply.'),true);
 }finally{x.restore();}
});
test('owner experiment is denied by default and ignores arbitrary prompt selectors',async()=>{
 const x=mock();
 try{
  const p=req();p.body.testVariant='candidate_d';
  const o=res();await chat(p,o);
  assert.equal(o.statusCode,403);
  assert.deepEqual(x.calls,[]);
  process.env.BLESS_AB_TEST_ENABLED='true';
  for(const unknown of ['unknown','SATURDAY_NIGHT','',null,{},'baseline']){
   const q=req();q.body.testVariant=unknown;const denied=res();
   await chat(q,denied);
   assert.equal(denied.statusCode,403);
   assert.equal(denied.body.speechTicket,undefined);
  }
  assert.deepEqual(x.calls,[]);
 }finally{x.restore();}
});
test('owner experiment disallows prior conversation and refuses unreviewed output',async()=>{
 const x=mock({allowOutput:false});
 process.env.BLESS_AB_TEST_ENABLED='true';
 try{
  const p=req([{role:'user',content:'hello'},{role:'assistant',content:'world'}]);
  p.body.testVariant='candidate_d';
  const invalid=res();await chat(p,invalid);
  assert.equal(invalid.statusCode,400);
  assert.deepEqual(x.calls,[]);
  const q=req();q.body.testVariant='candidate_d';
  const withheld=res();await chat(q,withheld);
  assert.equal(withheld.statusCode,403);
  assert.deepEqual(x.calls,['INPUT','MAIN','OUTPUT']);
  assert.equal(withheld.body.text,undefined);
  assert.equal(withheld.body.speechTicket,undefined);
 }finally{x.restore();}
});
