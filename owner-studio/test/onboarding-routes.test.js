import test from 'node:test';
import assert from 'node:assert/strict';
import chat from '../api/chat.js';
import consent from '../api/consent.js';
import tts from '../api/tts.js';
import {ticket} from '../lib/security.js';
const sessionId='123e4567-e89b-42d3-a456-426614174000';
const vars=['MAIN_PROVIDER','OWNER_EMAIL','OWNER_LIVE_ENABLED','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','GROQ_API_KEY',
 'HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED','SPEECH_SIGNING_SECRET',
 'ELEVENLABS_API_KEY','ELEVENLABS_VOICE_ID'];
function setup(){
 const old=vars.map(k=>process.env[k]),oldFetch=global.fetch;
 Object.assign(process.env,{
  MAIN_PROVIDER:'groq',OWNER_EMAIL:'owner@example.test',OWNER_LIVE_ENABLED:'true',
  SUPABASE_URL:'https://unit.test',SUPABASE_PUBLISHABLE_KEY:'fake-publishable',
  GROQ_API_KEY:'fake-model-key',SPEECH_SIGNING_SECRET:'test-'+('q'.repeat(64)),
  ELEVENLABS_API_KEY:'fake-tts-key',ELEVENLABS_VOICE_ID:'fake-voice-id'
 });
 process.env.HIGH_TONES_ENABLED='true';delete process.env.HIGH_TONES_REVIEW_APPROVED;
 process.env.AGE_ASSURANCE_VERIFIED='true';
 let providerCalls=0;
 global.fetch=async url=>{
  if(String(url)==='https://unit.test/auth/v1/user')return {ok:true,json:async()=>({
   id:'owner-id',email:'owner@example.test',email_confirmed_at:'2026-11-10T00:00:00Z'
  })};
  providerCalls++;throw Error('Provider should not be reached during denied preflight');
 };
 return {calls:()=>providerCalls,restore:()=>{
  vars.forEach((k,i)=>old[i]===undefined?delete process.env[k]:process.env[k]=old[i]);
  global.fetch=oldFetch;
 }};
}
function req(body){return {method:'POST',headers:{authorization:'Bearer token-123'},body};}
function res(){
 return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},
  end(payload){this.body=payload?JSON.parse(payload):null;}};
}
test('forged high-tone chat calls fail server-side with no Groq or ElevenLabs call',async()=>{
 const cfg=setup();
 try{
  for(const mode of ['FRIDAY','SATURDAY_NIGHT']){
   const out=res();
   await chat(req({text:'Hello there',mode,sessionId,consentGrant:'pretend-signed-ticket',history:[]}),out);
   assert.equal(out.statusCode,403);
   assert.match(out.body.error,/Elevated tone/);
  }
  assert.equal(cfg.calls(),0);
 }finally{cfg.restore();}
});
test('high-tone consent API itself refuses activation before independent gates',async()=>{
 const cfg=setup();
 try{
  const out=res();
  await consent(req({action:'start',sessionId,mode:'SATURDAY_NIGHT'}),out);
  assert.equal(out.statusCode,403);
  assert.equal(cfg.calls(),0);
 }finally{cfg.restore();}
});
test('unrecognized welcome names cannot request arbitrary unsigned TTS',async()=>{
 const cfg=setup();
 try{
  const out=res();
  await tts(req({welcome:'give me unapproved audio',text:'untrusted text'}),out);
  assert.equal(out.statusCode,403);
  assert.equal(cfg.calls(),0);
 }finally{cfg.restore();}
});

test('server revocation remains callable even with owner-live and elevated modes OFF',async()=>{
 const cfg=setup();
 try{
  process.env.OWNER_LIVE_ENABLED='false';
  process.env.HIGH_TONES_ENABLED='false';
  let dbCalls=0;
  global.fetch=async(url,options)=>{
   if(String(url)==='https://unit.test/auth/v1/user')return {ok:true,json:async()=>({
    id:'123e4567-e89b-42d3-a456-426614174000',
    email:'owner@example.test',email_confirmed_at:'2026-11-10T00:00:00Z'})};
   if(String(url)==='https://unit.test/rest/v1/rpc/bless_consent_transaction'){
    dbCalls++;const body=JSON.parse(options.body);
    assert.equal(body.p_action,'revoke');
    assert.equal(body.p_session_id,sessionId);
    return {ok:true,json:async()=>({revoked:true})};
   }
   throw Error('Unexpected upstream request '+url);
  };
  const out=res();await consent(req({action:'revoke',sessionId}),out);
  assert.equal(out.statusCode,200);
  assert.equal(out.body.revoked,true);
  assert.equal(dbCalls,1);
 }finally{cfg.restore();}
});
test('all flags true do NOT bypass missing verified-age database record',async()=>{
 const cfg=setup();
 try{
  process.env.HIGH_TONES_REVIEW_APPROVED='true';
  let modelCalls=0,ageCalls=0;
  global.fetch=async url=>{
   if(String(url)==='https://unit.test/auth/v1/user')return {ok:true,json:async()=>({
    id:'123e4567-e89b-42d3-a456-426614174000',
    email:'owner@example.test',email_confirmed_at:'2026-11-10T00:00:00Z'})};
   if(String(url).endsWith('/rpc/bless_owner_age_assured')){
    ageCalls++;return {ok:true,json:async()=>false};
   }
   modelCalls++;throw Error('Unexpected provider');
  };
  const challenge=res();
  await consent(req({action:'start',sessionId,mode:'FRIDAY'}),challenge);
  assert.equal(challenge.statusCode,403);
  const out=res();
  await chat(req({text:'Hello',mode:'SATURDAY_NIGHT',sessionId,consentGrant:'fake',history:[]}),out);
  assert.equal(out.statusCode,403);
  const spoken='A reviewed test response';
  const proof=ticket('123e4567-e89b-42d3-a456-426614174000',spoken,
   {mode:'FRIDAY',sessionId});
  const voice=res();
  await tts(req({text:spoken,ticket:proof,consentGrant:'revoked'}),voice);
  assert.equal(voice.statusCode,403);
  assert.equal(modelCalls,0);
  assert.equal(ageCalls,3);
 }finally{cfg.restore();}
});

test('a revocation during model work withholds the elevated reply before speech-ticket issuance',async()=>{
 const cfg=setup();
 try{
  process.env.HIGH_TONES_REVIEW_APPROVED='true';
  let checks=0,modelCalls=0;
  global.fetch=async(url,options)=>{
   const u=String(url);
   if(u==='https://unit.test/auth/v1/user')return {ok:true,json:async()=>({
    id:'123e4567-e89b-42d3-a456-426614174000',
    email:'owner@example.test',email_confirmed_at:'2026-11-10T00:00:00Z'})};
   if(u.endsWith('/rpc/bless_owner_age_assured'))return {ok:true,json:async()=>true};
   if(u.endsWith('/rpc/bless_consent_transaction')){
    checks++;return {ok:true,json:async()=>checks===1};
   }
   if(u.includes('/chat/completions')){
    modelCalls++;
    const model=JSON.parse(options.body).model;
    return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:model.includes('safeguard')?
      '{"allow":true,"category":"allowed"}':'Test reply from Bless.'}}]})};
   }
   throw Error('Unexpected provider URL: '+u);
  };
  const out=res();
  await chat(req({text:'Talk to me',mode:'FRIDAY',sessionId,
   consentGrant:'opaque-token-1234567890-abcdefghijklmnopqrstuvwxyz',history:[]}),out);
  assert.equal(out.statusCode,403);
  assert.match(out.body.error,/consent changed/);
  assert.equal(checks,2);
  assert.equal(modelCalls,3);
 }finally{cfg.restore();}
});
test('revoked elevated grant blocks ElevenLabs even with valid recent signed ticket',async()=>{
 const cfg=setup();
 try{
  process.env.HIGH_TONES_REVIEW_APPROVED='true';
  let ledgerChecks=0;
  global.fetch=async url=>{
   const u=String(url);
   if(u==='https://unit.test/auth/v1/user')return {ok:true,json:async()=>({
    id:'123e4567-e89b-42d3-a456-426614174000',
    email:'owner@example.test',email_confirmed_at:'2026-11-10T00:00:00Z'})};
   if(u.endsWith('/rpc/bless_owner_age_assured'))return {ok:true,json:async()=>true};
   if(u.endsWith('/rpc/bless_consent_transaction')){ledgerChecks++;return {ok:true,json:async()=>false};}
   throw Error('ElevenLabs must not receive revoked content');
  };
  const spoken='Friday-style reviewed response';
  const proof=ticket('123e4567-e89b-42d3-a456-426614174000',spoken,
   {mode:'FRIDAY',sessionId});
  const out=res();
  await tts(req({text:spoken,ticket:proof,consentGrant:'opaque-token-1234567890-abcdefghijklmnopqrstuvwxyz'}),out);
  assert.equal(out.statusCode,403);
  assert.match(out.body.error,/consent has expired or been withdrawn/);
  assert.equal(ledgerChecks,1);
 }finally{cfg.restore();}
});

// ElevenLabs diagnostic regression cases: fully synthetic network responses.
async function diagnosticCase(provider,{spoken='PRIVATE_SYNTHETIC_SPEECH_NO_LOG',afterSetup}={}){
 const cfg=setup(),oldWarn=console.warn,warnings=[];
 const proof=ticket('owner-id',spoken);
 const out=res(),chunks=[];
 let onClose=()=>{};
 out.on=(event,handler)=>{if(event==='close')onClose=handler;};
 out.disconnect=()=>{out.destroyed=true;onClose();};
 out.write=chunk=>{out.headersSent=true;chunks.push(Buffer.from(chunk));return true;};
 const originalEnd=out.end;
 out.end=function(payload){this.headersSent=true;return originalEnd.call(this,payload);};
 console.warn=(...values)=>warnings.push(values.join(' '));
 global.fetch=async(url,options)=>{
  if(String(url)==='https://unit.test/auth/v1/user')return {ok:true,json:async()=>({
   id:'owner-id',email:'owner@example.test',email_confirmed_at:'2026-11-10T00:00:00Z'})};
  assert.match(String(url),/^https:\/\/api\.elevenlabs\.io\/v1\/text-to-speech\//);
  assert.equal(options.headers['xi-api-key'],'fake-tts-key');
  return provider({url:String(url),options,out});
 };
 try{
  if(afterSetup)await afterSetup({out,proof});
  await tts(req({text:spoken,ticket:proof}),out);
  return {out,warnings,chunks,proof};
 }finally{console.warn=oldWarn;cfg.restore();}
}
function diagnosticRecords(warnings){
 return warnings.map(line=>{
  const divider=line.indexOf(' ');
  assert.ok(divider>0);
  return {prefix:line.slice(0,divider),data:JSON.parse(line.slice(divider+1))};
 });
}
const diagnosticBody=(values=[])=>({getReader(){let index=0;return {
 read:async()=>index<values.length?{done:false,value:values[index++]}:{done:true}
};}});

test('TTS diagnostics separate upstream HTTP errors, unknown statuses and missing 2xx bodies',async()=>{
 for(const [status,ok,body,code] of [
  [400,false,{},'BAD_REQUEST'],[401,false,{},'AUTH_FAILED'],
  [402,false,{},'BILLING_REQUIRED'],[403,false,{},'PERMISSION_DENIED'],
  [404,false,{},'VOICE_OR_ROUTE_NOT_FOUND'],[422,false,{},'BAD_REQUEST'],
  [429,false,{},'RATE_LIMITED'],[503,false,{},'PROVIDER_5XX'],
  [302,false,{},'UNCLASSIFIED_RESPONSE'],[204,true,null,'MISSING_AUDIO_BODY'],
  [200,true,null,'MISSING_AUDIO_BODY'],[undefined,false,{},'UNCLASSIFIED_RESPONSE']]){
  const {out,warnings}=await diagnosticCase(async()=>({ok,status,body,headers:{get:()=>null}}));
  assert.equal(out.statusCode,502);
  assert.equal(out.body.error,'Speech provider unavailable');
  assert.deepEqual(diagnosticRecords(warnings),[{prefix:'[tts-provider]',data:{
   stage:'ELEVENLABS',phase:'fetch',code,providerHttpStatus:status??null}}]);
 }
});

test('TTS request ID hash supports alphanumeric IDs but never logs raw provider headers or secrets',async()=>{
 const id='A7zQ9Klm18PP0RstUvWx20';
 const spoken='PRIVATE_SYNTHETIC_SPEECH_NO_LOG';
 const {warnings,proof}=await diagnosticCase(async()=>({ok:false,status:403,body:{},
  headers:{get:name=>name==='request-id'?id:null},
  providerDetails:'PRIVATE_PROVIDER_MESSAGE_NO_LOG'}),{spoken});
 const [{data}]=diagnosticRecords(warnings);
 assert.equal(data.code,'PERMISSION_DENIED');
 assert.match(data.requestIdSha256,/^[0-9a-f]{64}$/);
 const output=warnings.join('\n');
 for(const secret of [id,spoken,proof,'PRIVATE_PROVIDER_MESSAGE_NO_LOG','fake-tts-key',
  'fake-voice-id','Bearer token-123'])assert.equal(output.includes(secret),false);
 for(const unsafe of ['FAKE_PRIVATE_TOKEN_NO_LOG','sk_FAKE_KEY','line\nheader',
  'too-short','eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature']){
  const result=await diagnosticCase(async()=>({ok:false,status:400,body:{},
   headers:{get:()=>unsafe}}));
  assert.equal('requestIdSha256' in diagnosticRecords(result.warnings)[0].data,false);
 }
});

test('TTS logs survive throwing header access, malformed status and throwing logger',async()=>{
 const r=await diagnosticCase(async()=>({ok:false,status:NaN,body:{},
  headers:{get(){throw Error('PRIVATE_HEADER_EXCEPTION_NO_LOG');}}}));
 assert.deepEqual(diagnosticRecords(r.warnings)[0].data,{
  stage:'ELEVENLABS',phase:'fetch',code:'UNCLASSIFIED_RESPONSE',providerHttpStatus:null});
 const normal=console.warn;
 const also=await diagnosticCase(async()=>({ok:false,status:503,body:{},headers:{get:()=>null}}),{
  afterSetup:()=>{console.warn=()=>{throw Error('PRIVATE_LOGGER_FAILURE');};}
 });
 assert.equal(also.out.statusCode,502);
 assert.equal(console.warn,normal);
});

test('TTS fetch TIMEOUT and independent ABORTED retain phase and omit raw exception details',async()=>{
 for(const [name,code] of [['TimeoutError','TIMEOUT'],['AbortError','ABORTED'],
  ['TypeError','TRANSPORT_ERROR']]){
  const r=await diagnosticCase(async()=>{throw Object.assign(new Error('PRIVATE_RAW_ERROR_NO_LOG'),{name});});
  assert.equal(r.out.statusCode,500);
  assert.deepEqual(diagnosticRecords(r.warnings)[0].data,{
   stage:'ELEVENLABS',phase:'fetch',code,providerHttpStatus:null});
  assert.equal(r.warnings.join('').includes('PRIVATE_RAW_ERROR_NO_LOG'),false);
 }
});

test('TTS stream failures retain provider status, phase and hashed correlation ID',async()=>{
 for(const [name,code] of [['TimeoutError','TIMEOUT'],['AbortError','ABORTED'],
  ['Error','STREAM_ERROR']]){
  const r=await diagnosticCase(async()=>({ok:true,status:200,headers:{get:key=>
   key==='request-id'?'A7zQ9Klm18PP0RstUvWx20':'audio/mpeg'},
   body:{getReader:()=>({read:async()=>{throw Object.assign(new Error('PRIVATE_STREAM_ERR'),{name});}})}}));
  const [{prefix,data}]=diagnosticRecords(r.warnings);
  assert.equal(prefix,'[tts-provider]');
  assert.equal(data.phase,'stream');
  assert.equal(data.providerHttpStatus,200);
  assert.equal(data.code,code);
  assert.match(data.requestIdSha256,/^[0-9a-f]{64}$/);
  assert.equal(r.warnings.join('').includes('PRIVATE_STREAM_ERR'),false);
 }
});

test('TTS browser disconnect does not produce a false provider warning',async()=>{
 for(const phase of ['fetch','stream']){
  const r=await diagnosticCase(async({out})=>{
   if(phase==='fetch'){
    out.disconnect();throw Object.assign(new Error('CLIENT_LEFT'),{name:'AbortError'});
   }
   return {ok:true,status:200,headers:{get:()=>null},body:{
    getReader:()=>({read:async()=>{out.disconnect();throw Object.assign(new Error('CLIENT_LEFT'),{name:'AbortError'});}})}
   };
  });
  assert.equal(r.warnings.length,0);
 }
});

test('TTS clean audio, zero bytes, and unexpected content type produce accurate diagnostics',async()=>{
 const ok=await diagnosticCase(async()=>({ok:true,status:200,headers:{get:()=> 'audio/mpeg'},
  body:diagnosticBody([new Uint8Array([7,8,9])])}));
 assert.equal(ok.out.statusCode,200);
 assert.deepEqual(ok.chunks.map(x=>[...x]),[[7,8,9]]);
 assert.equal(ok.warnings.length,0);
 const empty=await diagnosticCase(async()=>({ok:true,status:200,headers:{get:()=> 'audio/mpeg'},
  body:diagnosticBody([new Uint8Array([])])}));
 assert.equal(empty.out.statusCode,200); // Preserve existing public response semantics.
 assert.deepEqual(diagnosticRecords(empty.warnings)[0].data,{
  stage:'ELEVENLABS',phase:'stream',code:'EMPTY_AUDIO_STREAM',providerHttpStatus:200});
 const wrong=await diagnosticCase(async()=>({ok:true,status:200,
  headers:{get:key=>key==='content-type'?'application/json':null},
  body:diagnosticBody([new Uint8Array([7,8])])}));
 assert.deepEqual(diagnosticRecords(wrong.warnings)[0].data,{
  stage:'ELEVENLABS',phase:'stream',code:'UNEXPECTED_CONTENT_TYPE',providerHttpStatus:200});
});

test('TTS client socket failures are not classified as ElevenLabs STREAM_ERROR',async()=>{
 const r=await diagnosticCase(async()=>({ok:true,status:200,headers:{get:()=>null},
  body:diagnosticBody([new Uint8Array([1,2,3])])}),{
  afterSetup:({out})=>{out.write=()=>{throw Error('PRIVATE_CLIENT_ERROR');};}
 });
 assert.deepEqual(diagnosticRecords(r.warnings),[{prefix:'[tts-delivery]',data:{
  stage:'CLIENT_DELIVERY',code:'WRITE_ERROR'}}]);
 assert.equal(r.warnings.join('').includes('PRIVATE_CLIENT_ERROR'),false);
});

test('TTS malformed upstream chunks are attributed to provider and not client delivery',async()=>{
 const r=await diagnosticCase(async()=>({ok:true,status:200,headers:{get:()=>null},
  body:diagnosticBody([Symbol('PRIVATE_INVALID_CHUNK')])}));
 assert.deepEqual(diagnosticRecords(r.warnings)[0].data,{
  stage:'ELEVENLABS',phase:'stream',code:'INVALID_AUDIO_CHUNK',providerHttpStatus:200});
});

test('TTS denied speech tickets still make zero provider calls and generate no diagnostics',async()=>{
 const cfg=setup(),oldWarn=console.warn,warnings=[];
 console.warn=(...args)=>warnings.push(args.join(' '));
 try{
  const out=res();let calls=0;
  global.fetch=async url=>{
   if(String(url)==='https://unit.test/auth/v1/user')return {ok:true,json:async()=>({
    id:'owner-id',email:'owner@example.test',email_confirmed_at:'2026-11-10T00:00:00Z'})};
   calls++;throw Error('UNAUTHORIZED_ELEVENLABS_CALL');
  };
  await tts(req({text:'unsigned private text',ticket:'invalid'}),out);
  assert.equal(out.statusCode,403);
  assert.equal(calls,0);
  assert.equal(warnings.length,0);
 }finally{console.warn=oldWarn;cfg.restore();}
});


test('TTS checks the timeout signal even if Undici throws AbortError',async()=>{
 const original=AbortSignal.timeout,controller=new AbortController();
 try{
  AbortSignal.timeout=function(ms){
   if(ms===45000)return controller.signal;
   return original.call(this,ms);
  };
  controller.abort();
  const result=await diagnosticCase(async()=>{
   throw Object.assign(new Error('PRIVATE_ABORT_TIMEOUT'),{name:'AbortError'});
  });
  assert.equal(diagnosticRecords(result.warnings)[0].data.code,'TIMEOUT');
  assert.equal(result.warnings.join('').includes('PRIVATE_ABORT_TIMEOUT'),false);
 }finally{AbortSignal.timeout=original;}
});

test('TTS getReader failures are upstream stream failures, not client failures',async()=>{
 const r=await diagnosticCase(async()=>({ok:true,status:200,headers:{get:()=>null},body:{
  getReader(){throw new Error('PRIVATE_READER_SETUP_ERROR');}
 }}));
 assert.deepEqual(diagnosticRecords(r.warnings)[0].data,{
  stage:'ELEVENLABS',phase:'stream',code:'STREAM_ERROR',providerHttpStatus:200});
 assert.equal(r.warnings.join('').includes('PRIVATE_READER_SETUP_ERROR'),false);
});

test('TTS res.end failures are client-delivery failures, not provider failures',async()=>{
 const r=await diagnosticCase(async()=>({ok:true,status:200,headers:{get:()=>null},
  body:diagnosticBody([new Uint8Array([1,2])])}),{
  afterSetup:({out})=>{out.end=()=>{throw new Error('PRIVATE_END_ERROR');};}
 });
 assert.deepEqual(diagnosticRecords(r.warnings)[0],{
  prefix:'[tts-delivery]',data:{stage:'CLIENT_DELIVERY',code:'END_ERROR'}});
 assert.equal(r.warnings.join('').includes('PRIVATE_END_ERROR'),false);
});

test('TTS malformed status property is never copied into diagnostics',async()=>{
 const r=await diagnosticCase(async()=>({ok:true,get status(){throw Error('PRIVATE_STATUS_ERROR');},
  body:null,headers:{get:()=>null}}));
 assert.deepEqual(diagnosticRecords(r.warnings)[0].data,{
  stage:'ELEVENLABS',phase:'fetch',code:'MISSING_AUDIO_BODY',providerHttpStatus:null});
 assert.equal(r.warnings.join('').includes('PRIVATE_STATUS_ERROR'),false);
});
