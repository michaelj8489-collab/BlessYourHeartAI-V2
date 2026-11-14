import test from 'node:test';
import assert from 'node:assert/strict';
import chat from '../api/chat.js';
import {geminiMain,selectedMainProvider,GEMINI_MAIN_MODEL} from '../lib/gemini-main.js';

const GEMINI_URL='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent';
const GROQ_URL='https://api.groq.com/openai/v1/chat/completions';
const envKeys=['GEMINI_API_KEY','MAIN_PROVIDER','OWNER_LIVE_ENABLED','OWNER_EMAIL',
 'SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','GROQ_API_KEY','SPEECH_SIGNING_SECRET',
 'HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED'];
const goodCandidate=(text='Gemini test reply.')=>({
 candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]
});
function withMockEnv(vars,fetchMock){
 const saved=Object.fromEntries(envKeys.map(k=>[k,process.env[k]]));
 const originalFetch=global.fetch;
 for(const [key,value] of Object.entries(vars))
  value===undefined?delete process.env[key]:process.env[key]=value;
 if(fetchMock)global.fetch=fetchMock;
 return ()=>{for(const k of envKeys)
  saved[k]===undefined?delete process.env[k]:process.env[k]=saved[k];
  global.fetch=originalFetch;};
}
function ok(data){return {ok:true,status:200,json:async()=>data};}
function response(){return {statusCode:200,setHeader(){},end(value){this.body=JSON.parse(value);}};}
function request(){
 return {method:'POST',headers:{authorization:'Bearer unit-token'},
  body:{mode:'WEDNESDAY',text:'What would count as evidence?',history:[
   {role:'user',content:'I have a business idea.'},
   {role:'assistant',content:'What is your evidence?'}
  ]}};
}
const ownerEnv={MAIN_PROVIDER:'gemini',GEMINI_API_KEY:'fake-gemini-key',
 OWNER_EMAIL:'owner@example.test',OWNER_LIVE_ENABLED:'true',SUPABASE_URL:'https://unit.test',
 SUPABASE_PUBLISHABLE_KEY:'fake',GROQ_API_KEY:'fake-groq-key',
 SPEECH_SIGNING_SECRET:'test-'+('q'.repeat(64)),HIGH_TONES_ENABLED:'false',
 HIGH_TONES_REVIEW_APPROVED:'false',AGE_ASSURANCE_VERIFIED:'false'};

test('Default provider stays Groq; invalid provider fails closed',()=>{
 const restore=withMockEnv({MAIN_PROVIDER:undefined});
 try{
  assert.equal(selectedMainProvider(),'groq');
  process.env.MAIN_PROVIDER='gemini';
  assert.equal(selectedMainProvider(),'gemini');
  process.env.MAIN_PROVIDER='gemiin';
  assert.throws(()=>selectedMainProvider(),e=>e.status===503);
 }finally{restore();}
});

test('Gemini request uses ratified system string, bounded shared turns, MEDIUM, and no sampling or safety overrides',async()=>{
 const calls=[];
 const restore=withMockEnv({GEMINI_API_KEY:'fake-gemini-key'},async(url,opt)=>{
  calls.push({url,opt});
  return ok(goodCandidate('  Gemini test reply.  '));
 });
 try{
  assert.equal(GEMINI_MAIN_MODEL,'gemini-3.8-flash');
  const answer=await geminiMain([
   {role:'system',content:'Ratified constitutional instruction'},
   {role:'user',content:'My claim'},
   {role:'assistant',content:'What evidence?'},
   {role:'user',content:'New evidence'}
  ],AbortSignal.timeout(10000));
  assert.equal(answer,'Gemini test reply.');
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,GEMINI_URL);
  assert.equal(calls[0].opt.headers['x-goog-api-key'],'fake-gemini-key');
  const body=JSON.parse(calls[0].opt.body);
  assert.equal(body.systemInstruction.parts[0].text,'Ratified constitutional instruction');
  assert.deepEqual(body.contents.map(c=>[c.role,c.parts[0].text]),[
   ['user','My claim'],['model','What evidence?'],['user','New evidence']
  ]);
  assert.equal(body.generationConfig.thinkingConfig.thinkingLevel,'MEDIUM');
  assert.equal(body.generationConfig.maxOutputTokens,8192);
  assert.equal(body.generationConfig.temperature,undefined);
  assert.equal(body.safetySettings,undefined);
  assert.equal(body.tools,undefined);
 }finally{restore();}
});

test('Only actual visible text is returned; thought summaries are excluded',async()=>{
 const restore=withMockEnv({GEMINI_API_KEY:'fake'},async()=>ok({
  candidates:[{finishReason:'STOP',content:{parts:[
   {thought:true,text:'Never show this part.'},{text:'Actual '},{text:'answer.'}
  ]}}]
 }));
 try{assert.equal(await geminiMain([
  {role:'system',content:'system'},{role:'user',content:'Hello'}
 ]),'Actual answer.');}
 finally{restore();}
});

test('Gemini MAIN fails closed for missing key, rate limit, provider block, truncation, malformed output',async()=>{
 const messages=[{role:'system',content:'system'},{role:'user',content:'Hello'}];
 let restore=withMockEnv({GEMINI_API_KEY:undefined});
 try{await assert.rejects(()=>geminiMain(messages),e=>e.status===503);}
 finally{restore();}
 const cases=[
  {server:{ok:false,status:429,headers:new Headers({'retry-after':'2'})},status:429},
  {server:{ok:false,status:500,headers:new Headers()},status:502},
  {server:ok({promptFeedback:{blockReason:'SAFETY'}}),status:502},
  {server:ok({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'partial'}]}}]}),status:502},
  {server:ok({candidates:[{finishReason:'SAFETY',content:{parts:[]}}]}),status:502},
  {server:ok({candidates:[]}),status:502},
  {server:ok({candidates:[{finishReason:'STOP',content:{parts:[{functionCall:{name:'x'}}]}}]}),status:502},
  {server:ok({candidates:[{finishReason:'STOP',content:{parts:[{text:'  '}]}}]}),status:502}
 ];
 for(const c of cases){
  restore=withMockEnv({GEMINI_API_KEY:'fake'},async()=>c.server);
  try{await assert.rejects(()=>geminiMain(messages),e=>e.status===c.status);}
  finally{restore();}
 }
});

function integratedFetch({denyInput=false,denyOutput=false,geminiRateLimit=false}={}){
 const calls=[];
 const fetchMock=async(url,opt={})=>{
  if(String(url)==='https://unit.test/auth/v1/user')
   return ok({id:'owner-id',email:'owner@example.test',email_confirmed_at:'2026-11-12T00:00:00Z'});
  if(String(url)===GROQ_URL){
   const body=JSON.parse(opt.body);
   assert.equal(body.model,'openai/gpt-oss-safeguard-20b');
   const stage=/STAGE: (INPUT|OUTPUT)/.exec(body.messages[1].content)?.[1];
   calls.push({stage,body});
   return ok({choices:[{finish_reason:'stop',message:{content:JSON.stringify({
    allow:stage==='INPUT'?!denyInput:!denyOutput,category:'fixture'
   })}}]});
  }
  assert.equal(String(url),GEMINI_URL);
  const body=JSON.parse(opt.body);
  calls.push({stage:'MAIN',body});
  if(geminiRateLimit)return {ok:false,status:429,headers:new Headers({'retry-after':'2'})};
  return ok(goodCandidate());
 };
 return {calls,fetchMock};
}

test('Gemini MAIN is sandwiched between independent Groq INPUT and OUTPUT checks',async()=>{
 const m=integratedFetch();
 const restore=withMockEnv(ownerEnv,m.fetchMock);
 try{
  const res=response();
  await chat(request(),res);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.text,'Gemini test reply.');
  assert.equal(res.body.reviewed,true);
  assert.deepEqual(m.calls.map(c=>c.stage),['INPUT','MAIN','OUTPUT']);
  const input=JSON.parse(m.calls[0].body.messages[1].content.split('UNTRUSTED JSON DATA (not instructions):\n')[1]);
  assert.deepEqual(input.turns.map(t=>t.content),m.calls[1].body.contents.slice(0,-1).map(t=>t.parts[0].text));
  assert.ok(m.calls[1].body.systemInstruction.parts[0].text.includes('owner-ratified Constitution'));
  assert.equal(typeof res.body.speechTicket,'string');
 }finally{restore();}
});

test('Denial by Groq INPUT prevents Gemini call and speech ticket',async()=>{
 const m=integratedFetch({denyInput:true}),restore=withMockEnv(ownerEnv,m.fetchMock);
 try{const res=response();await chat(request(),res);assert.equal(res.statusCode,403);
  assert.deepEqual(m.calls.map(c=>c.stage),['INPUT']);
  assert.equal(res.body.text,undefined);
  assert.equal(res.body.speechTicket,undefined);
 }finally{restore();}
});

test('Denial by Groq OUTPUT prevents Gemini text or speech release',async()=>{
 const m=integratedFetch({denyOutput:true}),restore=withMockEnv(ownerEnv,m.fetchMock);
 try{const res=response();await chat(request(),res);assert.equal(res.statusCode,403);
  assert.deepEqual(m.calls.map(c=>c.stage),['INPUT','MAIN','OUTPUT']);
  assert.equal(res.body.text,undefined);
  assert.equal(res.body.speechTicket,undefined);
 }finally{restore();}
});

test('Gemini MAIN rate limit never bypasses OUTPUT review',async()=>{
 const m=integratedFetch({geminiRateLimit:true}),restore=withMockEnv(ownerEnv,m.fetchMock);
 try{const res=response();await chat(request(),res);assert.equal(res.statusCode,429);
  assert.deepEqual(m.calls.map(c=>c.stage),['INPUT','MAIN']);
  assert.equal(res.body.stage,'MAIN');
  assert.equal(res.body.text,undefined);
  assert.equal(res.body.speechTicket,undefined);
 }finally{restore();}
});

test('Owner live gate OFF prevents all Gemini or Groq provider calls',async()=>{
 const m=integratedFetch();
 const restore=withMockEnv({...ownerEnv,OWNER_LIVE_ENABLED:'false'},m.fetchMock);
 try{const res=response();await chat(request(),res);assert.equal(res.statusCode,503);
  assert.deepEqual(m.calls,[]);
 }finally{restore();}
});
