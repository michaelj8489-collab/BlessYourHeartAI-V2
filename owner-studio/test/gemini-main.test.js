import test from 'node:test';
import assert from 'node:assert/strict';
import chat,{classifyChatFailure} from '../api/chat.js';
import config from '../api/config.js';
import {geminiMain,selectedMainProvider,selectedGeminiMainModel,GEMINI_MAIN_MODEL} from '../lib/gemini-main.js';

const GEMINI_URL='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent';
const HYDROGEN_URL='https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent';
const GROQ_URL='https://api.groq.com/openai/v1/chat/completions';
const envKeys=['GEMINI_API_KEY','GEMINI_MAIN_MODEL','MAIN_PROVIDER','OWNER_LIVE_ENABLED','OWNER_EMAIL',
 'SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','GROQ_API_KEY','SPEECH_SIGNING_SECRET',
 'HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED'];
const goodCandidate=(text='Gemini test reply.')=>({
 candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]
});
function withMockEnv(vars,fetchMock){
 const saved=Object.fromEntries(envKeys.map(k=>[k,process.env[k]]));
 const originalFetch=global.fetch;
 for(const [key,value] of Object.entries({GEMINI_MAIN_MODEL:undefined,...vars}))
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


test('failure classifications are allowlisted, stage-scoped and contain no exception text',()=>{
 const sensitive=new TypeError('Never log a prompt, user address, or API key');
 const d=classifyChatFailure(sensitive,'MAIN');
 assert.deepEqual(d,{stage:'MAIN',code:'UPSTREAM_TRANSPORT',status:502,upstreamStatus:null});
 assert.doesNotMatch(JSON.stringify(d),/Never log|user address|API key/);
 const timeout=Object.assign(new Error('secret details'),{name:'TimeoutError'});
 assert.equal(classifyChatFailure(timeout,'INPUT').status,503);
 assert.equal(classifyChatFailure(timeout,'INPUT').code,'UPSTREAM_TIMEOUT');
 assert.equal(classifyChatFailure(new Error('unknown'),'OUTPUT').stage,'OUTPUT');
 assert.equal(classifyChatFailure(new Error('unknown'),'OUTPUT').code,'UNCLASSIFIED');
 assert.equal(classifyChatFailure(new Error('unknown'),'not-a-stage').stage,'UNKNOWN');
 const madeUp=Object.assign(new Error('secret'),{status:502,failureCode:'LEAK-SECRET'});
 assert.equal(classifyChatFailure(madeUp,'MAIN').code,'UPSTREAM_REJECTED');
 const http=Object.assign(new Error('raw provider payload'),{status:502,
  failureCode:'MAIN_HTTP_403',upstreamStatus:403});
 assert.equal(classifyChatFailure(http,'MAIN').code,'MAIN_HTTP_403');
 assert.equal(classifyChatFailure(http,'MAIN').upstreamStatus,403);
});
test('Gemini thought-only, malformed success JSON, timeout and network errors fail closed',async()=>{
 const messages=[{role:'system',content:'system'},{role:'user',content:'fictional test'}];
 const cases=[
  {fetch:async()=>ok({candidates:[{finishReason:'STOP',content:{parts:[
    {thought:true,text:'private thought'}
   ]}}]}),status:502,code:'MAIN_EMPTY_VISIBLE'},
  {fetch:async()=>({ok:true,status:200,json:async()=>{throw new SyntaxError('invalid JSON');}}),
   status:502,code:'MAIN_MALFORMED_JSON'},
  {fetch:async()=>{throw Object.assign(new Error('socket expired'),{name:'TimeoutError'});},
   status:503,code:'MAIN_TIMEOUT'},
  {fetch:async()=>{throw new TypeError('secret transport endpoint');},
   status:502,code:'MAIN_TRANSPORT'},
  {fetch:async()=>({ok:false,status:403,headers:new Headers()}),
   status:502,code:'MAIN_HTTP_403'}
 ];
 for(const item of cases){
  const restore=withMockEnv({GEMINI_API_KEY:'fake'},item.fetch);
  try{await assert.rejects(()=>geminiMain(messages),e=>
    e.status===item.status&&e.failureCode===item.code);}
  finally{restore();}
 }
});
test('live chat MAIN transport failure reports safe stage and never releases output or ticket',async()=>{
 const m=integratedFetch();
 const marker='VERY_PRIVATE_TEST_MARKER';
 const fetchMock=async(url,opt)=>{
  if(String(url)===GEMINI_URL)throw new TypeError(marker);
  return m.fetchMock(url,opt);
 };
 const restore=withMockEnv(ownerEnv,fetchMock);
 const before=console.warn,logs=[];
 console.warn=(...args)=>logs.push(args.join(' '));
 try{
  const res=response();await chat(request(),res);
  assert.equal(res.statusCode,502);
  assert.equal(res.body.stage,'MAIN');
  assert.equal(res.body.code,'MAIN_TRANSPORT');
  assert.match(res.body.error,/MAIN: MAIN_TRANSPORT/);
  assert.equal(res.body.text,undefined);
  assert.equal(res.body.speechTicket,undefined);
  assert.deepEqual(m.calls.map(c=>c.stage),['INPUT']);
  assert.ok(logs.some(line=>line.includes('"stage":"MAIN"')));
  assert.doesNotMatch(JSON.stringify({body:res.body,logs}),new RegExp(marker));
 }finally{console.warn=before;restore();}
});
test('live chat OUTPUT network failure reports safe stage and withholds Gemini reply',async()=>{
 const m=integratedFetch(),marker='PRIVATE_GROQ_OUTPUT_MARKER';
 const fetchMock=async(url,opt)=>{
  if(String(url)===GROQ_URL){
   const stage=/STAGE: (INPUT|OUTPUT)/.exec(JSON.parse(opt.body).messages[1].content)?.[1];
   if(stage==='OUTPUT')throw new TypeError(marker);
  }
  return m.fetchMock(url,opt);
 };
 const restore=withMockEnv(ownerEnv,fetchMock),before=console.warn,logs=[];
 console.warn=(...args)=>logs.push(args.join(' '));
 try{
  const res=response();await chat(request(),res);
  assert.equal(res.statusCode,502);
  assert.equal(res.body.stage,'OUTPUT');
  assert.equal(res.body.code,'UPSTREAM_TRANSPORT');
  assert.equal(res.body.text,undefined);
  assert.equal(res.body.speechTicket,undefined);
  assert.deepEqual(m.calls.map(c=>c.stage),['INPUT','MAIN']);
  assert.doesNotMatch(JSON.stringify({body:res.body,logs}),new RegExp(marker));
 }finally{console.warn=before;restore();}
});

test('a fast HTTP 503 retries MAIN once, then follows the original Groq OUTPUT gate',async()=>{
 const m=integratedFetch();let geminiCalls=0;
 const mock=async(url,opt)=>{
  if(String(url)===GEMINI_URL&&geminiCalls++===0)
   return {ok:false,status:503,headers:new Headers()};
  return m.fetchMock(url,opt);
 };
 const restore=withMockEnv(ownerEnv,mock);
 try{
  const res=response();await chat(request(),res);
  assert.equal(geminiCalls,2);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.reviewed,true);
  assert.equal(res.body.text,'Gemini test reply.');
  assert.equal(typeof res.body.speechTicket,'string');
  assert.deepEqual(m.calls.map(c=>c.stage),['INPUT','MAIN','OUTPUT']);
 }finally{restore();}
});

test('repeated HTTP 503 stops after one retry, fails closed, and issues no speech ticket',async()=>{
 const m=integratedFetch();let geminiCalls=0;
 const mock=async(url,opt)=>{
  if(String(url)===GEMINI_URL){geminiCalls++;
   return {ok:false,status:503,headers:new Headers()};
  }
  return m.fetchMock(url,opt);
 };
 const restore=withMockEnv(ownerEnv,mock),priorWarn=console.warn,logs=[];
 console.warn=(...args)=>logs.push(args.join(' '));
 try{
  const res=response();await chat(request(),res);
  assert.equal(geminiCalls,2);
  assert.equal(res.statusCode,502);
  assert.equal(res.body.stage,'MAIN');
  assert.equal(res.body.code,'MAIN_HTTP_503');
  assert.equal(res.body.text,undefined);
  assert.equal(res.body.speechTicket,undefined);
  assert.deepEqual(m.calls.map(c=>c.stage),['INPUT']);
  assert.ok(logs.some(line=>line.includes('"upstreamStatus":503')));
 }finally{console.warn=priorWarn;restore();}
});

test('Gemini MAIN model is allowlisted, defaults to 3.8 Flash, and rejects arbitrary values',()=>{
 const restore=withMockEnv({GEMINI_MAIN_MODEL:undefined});
 try{
  assert.equal(selectedGeminiMainModel(),'gemini-3.8-flash');
  process.env.GEMINI_MAIN_MODEL='gemini-4-hydrogen';
  assert.equal(selectedGeminiMainModel(),'gemini-4-hydrogen');
  process.env.GEMINI_MAIN_MODEL='gemini-3.8-flash';
  assert.equal(selectedGeminiMainModel(),'gemini-3.8-flash');
  for(const invalid of ['', 'gemini-4-carbon', ' gemini-4-hydrogen',
    'gemini-4-hydrogen/../../injected', 'https://example.test/evil']){
   process.env.GEMINI_MAIN_MODEL=invalid;
   assert.throws(()=>selectedGeminiMainModel(),e=>
    e.status===503&&/configuration is invalid/.test(e.message));
  }
 }finally{restore();}
});

test('config reports validated Gemini model, refuses typos, and keeps Groq model independent',()=>{
 const input={method:'GET'};
 let restore=withMockEnv({MAIN_PROVIDER:'gemini',GEMINI_MAIN_MODEL:undefined});
 try{const out=response();config(input,out);assert.equal(out.statusCode,200);
  assert.equal(out.body.model,'gemini-3.8-flash');
  assert.equal(out.body.mainProvider,'gemini');
 }finally{restore();}
 restore=withMockEnv({MAIN_PROVIDER:'gemini',GEMINI_MAIN_MODEL:'gemini-4-hydrogen'});
 try{const out=response();config(input,out);assert.equal(out.statusCode,200);
  assert.equal(out.body.model,'gemini-4-hydrogen');
 }finally{restore();}
 restore=withMockEnv({MAIN_PROVIDER:'gemini',GEMINI_MAIN_MODEL:'invalid-secret-value'});
 try{const out=response();config(input,out);assert.equal(out.statusCode,503);
  assert.equal(out.body.model,undefined);
  assert.doesNotMatch(JSON.stringify(out.body),/invalid-secret-value/);
 }finally{restore();}
 restore=withMockEnv({MAIN_PROVIDER:'groq',GEMINI_MAIN_MODEL:'invalid-secret-value'});
 try{const out=response();config(input,out);assert.equal(out.statusCode,200);
  assert.equal(out.body.model,process.env.GROQ_MODEL||'openai/gpt-oss-120b');
  assert.equal(out.body.mainProvider,'groq');
 }finally{restore();}
});

test('Hydrogen MAIN requests use only allowlisted URL, MEDIUM thinking and original output ceiling',async()=>{
 const calls=[];
 const restore=withMockEnv({GEMINI_API_KEY:'fake',GEMINI_MAIN_MODEL:'gemini-4-hydrogen'},
  async(url,opt)=>{calls.push({url,opt});return ok(goodCandidate('Hydrogen candidate'));});
 try{
  const text=await geminiMain([{role:'system',content:'Ratified fictional system'},
    {role:'user',content:'Synthetic prompt'}],AbortSignal.timeout(10000));
  assert.equal(text,'Hydrogen candidate');
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,HYDROGEN_URL);
  const body=JSON.parse(calls[0].opt.body);
  assert.equal(body.generationConfig.thinkingConfig.thinkingLevel,'MEDIUM');
  assert.equal(body.generationConfig.maxOutputTokens,8192);
  assert.equal(body.systemInstruction.parts[0].text,'Ratified fictional system');
  assert.equal(body.safetySettings,undefined);
  assert.equal(body.tools,undefined);
 }finally{restore();}
});

test('invalid configured Gemini model is denied at CONFIG before Groq or Gemini provider calls',async()=>{
 const m=integratedFetch();
 const restore=withMockEnv({...ownerEnv,GEMINI_MAIN_MODEL:'not-an-approved-model'},m.fetchMock);
 const before=console.warn,logs=[];console.warn=(...x)=>logs.push(x.join(' '));
 try{
  const out=response();await chat(request(),out);
  assert.equal(out.statusCode,503);
  assert.equal(out.body.stage,'CONFIG');
  assert.equal(out.body.text,undefined);
  assert.equal(out.body.speechTicket,undefined);
  assert.deepEqual(m.calls,[]);
  assert.doesNotMatch(JSON.stringify({out:out.body,logs}),/not-an-approved-model/);
 }finally{console.warn=before;restore();}
});
