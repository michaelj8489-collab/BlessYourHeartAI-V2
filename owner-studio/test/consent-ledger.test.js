import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ageAssured,consentRpc,validConsentGrant,highTonesEnabled} from '../lib/consent.js';

const sid='123e4567-e89b-42d3-a456-426614174000';
const bearer='Bearer test-owner-jwt';
const keys=['OWNER_LIVE_ENABLED','HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY'];
function setup(){
 const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 const oldFetch=global.fetch;
 Object.assign(process.env,{SUPABASE_URL:'https://test.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test-publishable',
   HIGH_TONES_ENABLED:'true',HIGH_TONES_REVIEW_APPROVED:'true',AGE_ASSURANCE_VERIFIED:'true'});
 return ()=>{for(const k of keys){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}global.fetch=oldFetch;};
}
function request(){return {headers:{authorization:bearer}};}
test('elevated release always fails closed with missing reviewer or age flags',()=>{
 const restore=setup();
 try{
  for(const key of ['HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED']){
   delete process.env[key];assert.equal(highTonesEnabled(),false,key);process.env[key]='true';
  }
  assert.equal(highTonesEnabled(),true);
 }finally{restore();}
});
test('age assurance must be backed by an authenticated server-side assertion',async()=>{
 const restore=setup();
 try{
  const calls=[];
  global.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>false};};
  assert.equal(await ageAssured(request()),false);
  assert.equal(calls.length,1);
  assert.match(calls[0].url,/\/rpc\/bless_owner_age_assured$/);
  assert.equal(calls[0].options.headers.Authorization,bearer);
  global.fetch=async()=>{throw Error('Database offline');};
  assert.equal(await ageAssured(request()),false);
  delete process.env.AGE_ASSURANCE_VERIFIED;
  assert.equal(await ageAssured(request()),false);
 }finally{restore();}
});
test('consent state is resolved using authenticated owner-bound database RPC; faults deny',async()=>{
 const restore=setup();
 try{
  const calls=[];
  global.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({stage:1,challenge:'fresh-random'})};};
  const result=await consentRpc(request(),{action:'start',sessionId:sid,mode:'SATURDAY_NIGHT'});
  assert.equal(result.stage,1);
  assert.match(calls[0].url,/\/rpc\/bless_consent_transaction$/);
  assert.equal(calls[0].options.headers.Authorization,bearer);
  assert.deepEqual(JSON.parse(calls[0].options.body),{
   p_action:'start',p_session_id:sid,p_mode:'SATURDAY_NIGHT',p_challenge:null,p_answer:null,p_grant:null});
  await assert.rejects(()=>consentRpc(request(),{action:'start',sessionId:'invalid',mode:'FRIDAY'}));
  global.fetch=async()=>({ok:false,status:500});
  await assert.rejects(()=>consentRpc(request(),{action:'check',sessionId:sid,mode:'FRIDAY',grant:'opaque-token-1234567890-abcdefghijklmnopqrstuvwxyz'}));
 }finally{restore();}
});
test('elevated grant validation rejects absent, stale or unverified grant without relying on signature',async()=>{
 const restore=setup();
 try{
  global.fetch=async()=>({ok:true,json:async()=>true});
  assert.equal(await validConsentGrant(request(),sid,'FRIDAY',''),false);
  assert.equal(await validConsentGrant(request(),'not-a-uuid','FRIDAY','token'),false);
  assert.equal(await validConsentGrant(request(),sid,'SUNDAY','token'),false);
  assert.equal(await validConsentGrant(request(),sid,'FRIDAY','opaque-token-1234567890-abcdefghijklmnopqrstuvwxyz'),true);
  global.fetch=async()=>{throw Error('network failure');};
  assert.equal(await validConsentGrant(request(),sid,'FRIDAY','opaque-token-1234567890-abcdefghijklmnopqrstuvwxyz'),false);
 }finally{restore();}
});
test('SQL state machine has private RLS storage, atomic consumption, expiry and owner scoping',()=>{
 const sql=readFileSync(new URL('../sql/owner_consents.sql',import.meta.url),'utf8');
 for(const part of ['bless_private.consent_sessions','enable row level security','auth.uid()',
  'for update','challenge_expires_at','grant_expires_at','revoke all on function','grant execute',
  'bless_owner_age_assured','bless_consent_transaction','grant_hash=null','challenge_hash=null'])
  assert.ok(sql.toLowerCase().includes(part.toLowerCase()),part);
});

test('direct PostgREST consent RPC also requires trusted age proof; revocation remains available',()=>{
 const sql=readFileSync(new URL('../sql/owner_consents.sql',import.meta.url),'utf8');
 const gate="IF p_action <> 'revoke' AND NOT public.bless_owner_age_assured() THEN RETURN NULL; END IF;";
 const revoke=sql.indexOf("IF p_action='revoke' THEN");
 const returnRevoke=sql.indexOf("RETURN pg_catalog.jsonb_build_object('revoked',true)");
 const ageGate=sql.indexOf(gate);
 const grantPath=sql.indexOf("IF p_action='start' THEN");
 assert.ok(revoke>=0&&returnRevoke>revoke&&ageGate>returnRevoke&&grantPath>ageGate,
  'revocation must precede age check, which must precede minting a new challenge');
 assert.equal(sql.split(gate).length,2,'exactly one independent database-level age check');
});
