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
