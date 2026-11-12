import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {requireAgeverifConfig,newState} from '../lib/ageverif-test.js';
import {validLiveResources,exchangeLiveCode,recordLiveAssurance,attestationDigest} from '../lib/ageverif-live.js';
import complete from '../api/age-complete.js';
const OWNER='11111111-2222-4333-8444-555555555555';
const CB='https://blessyourheartai.live/api/age-callback';
const now=()=>Math.floor(Date.now()/1000);
const good=()=>({verified:true,uid:'LIVE_UID_123456789',age_threshold:18,assurance_level:'STRICT',expires_at:now()+3600,country:'US'});
const keys=['AGEVERIF_ENV','AGEVERIF_LIVE_WRITE_ENABLED','AGEVERIF_LIVE_CLIENT_ID','AGEVERIF_LIVE_CLIENT_SECRET','AGEVERIF_CLIENT_ID','AGEVERIF_CLIENT_SECRET','AGEVERIF_REDIRECT_URI','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','AGEVERIF_ATTESTATION_HMAC_KEY','SUPABASE_PUBLISHABLE_KEY','OWNER_EMAIL'];
const liveEnv=()=>({AGEVERIF_ENV:'live',AGEVERIF_LIVE_WRITE_ENABLED:'true',AGEVERIF_LIVE_CLIENT_ID:'LIVE_CLIENT',
 AGEVERIF_LIVE_CLIENT_SECRET:'LIVE_SECRET',AGEVERIF_CLIENT_ID:'TEST_CLIENT',AGEVERIF_CLIENT_SECRET:'TEST_SECRET',
 AGEVERIF_REDIRECT_URI:CB,SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'public',
 SUPABASE_SERVICE_ROLE_KEY:'service-test-'.padEnd(64,'x'),
 AGEVERIF_ATTESTATION_HMAC_KEY:'digest-test-'.padEnd(64,'y'),OWNER_EMAIL:'owner@example.com'});
function withEnv(next){const before=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 for(const k of keys)delete process.env[k];Object.assign(process.env,next);
 return ()=>{for(const k of keys){if(before[k]===undefined)delete process.env[k];else process.env[k]=before[k]}}}
test('LIVE config is disabled unless separately gated and distinct from TEST',()=>{
 const restore=withEnv({...liveEnv(),AGEVERIF_LIVE_WRITE_ENABLED:'false'});
 try{assert.throws(requireAgeverifConfig,e=>e.status===503);
  process.env.AGEVERIF_LIVE_WRITE_ENABLED='true';assert.equal(requireAgeverifConfig().mode,'live');
  process.env.AGEVERIF_LIVE_CLIENT_ID='TEST_CLIENT';assert.throws(requireAgeverifConfig,e=>e.status===503);
  process.env.AGEVERIF_ENV='invalid';assert.throws(requireAgeverifConfig,e=>e.status===503);
 }finally{restore();}
});
test('LIVE evidence must be strict canonical, real and unexpired',()=>{
 assert.equal(validLiveResources(good()),true);
 for(const bad of [{...good(),verified:false},{...good(),verified:'true'},
   {...good(),age_threshold:17},{...good(),age_threshold:'18'},
   {...good(),assurance_level:'MOCK'},{...good(),assurance_level:'STANDARD_TEST'},
   {...good(),assurance_level:'18+ (Standard)'},{...good(),assurance_level:'strict'},
   {...good(),assurance_level:' STRICT '},{...good(),expires_at:now()-1},
   {...good(),expires_at:String(now()+3600)},{...good(),uid:'bad'},
   {...good(),uid:'name with spaces'},null,[],{}])
   assert.equal(validLiveResources(bad),false,JSON.stringify(bad));
});
test('LIVE exchange calls authenticated server-to-server endpoints; no TEST markers',async()=>{
 const orig=globalThis.fetch;let call=0;
 globalThis.fetch=async()=>({ok:true,json:async()=>++call===1?
  {token_type:'Bearer',access_token:'PRIVATE_TOKEN'}:{resources:good()}});
 const config={mode:'live',clientId:'LIVE_CLIENT',clientSecret:'LIVE_SECRET',redirectUri:CB};
 try{const evidence=await exchangeLiveCode(config,'good-code');
  assert.equal(evidence.uid,'LIVE_UID_123456789');
  call=0;globalThis.fetch=async()=>({ok:true,json:async()=>++call===1?
   {token_type:'Bearer',access_token:'PRIVATE_TOKEN'}:
   {resources:{...good(),assurance_level:'SANDBOX'}}});
  await assert.rejects(exchangeLiveCode(config,'good-code'),e=>e.status===403);
 }finally{globalThis.fetch=orig;}
});
test('HMAC digest is owner-bound and not raw provider UID',()=>{
 const key='secret-test-'.padEnd(64,'x');
 const a=attestationDigest(OWNER,'client','LIVE_UID_123456789',key);
 assert.match(a,/^[0-9a-f]{64}$/);
 assert.notEqual(a,attestationDigest('99999999-2222-4333-8444-555555555555','client','LIVE_UID_123456789',key));
 assert.throws(()=>attestationDigest(OWNER,'client','LIVE_UID_123456789','short'));
});
test('write requires service-role credential and sends only keyed digest',async()=>{
 const restore=withEnv(liveEnv()),orig=globalThis.fetch;const sent=[];
 globalThis.fetch=async(url,options)=>{sent.push({url,options});return {ok:true,json:async()=>true}};
 try{
  const evidence={uid:good().uid,assuranceLevel:'STRICT',ageThreshold:18,expiresAt:now()+3600};
  assert.equal(await recordLiveAssurance(OWNER,requireAgeverifConfig(),evidence),true);
  assert.equal(sent.length,1);assert.match(sent[0].url,/bless_ageverif_record_assurance$/);
  assert.equal(sent[0].options.headers.Authorization,'Bearer '+process.env.SUPABASE_SERVICE_ROLE_KEY);
  assert.equal(sent[0].options.body.includes('LIVE_UID_123456789'),false);
  assert.match(JSON.parse(sent[0].options.body).p_attestation_digest,/^[0-9a-f]{64}$/);
  globalThis.fetch=async()=>({ok:true,json:async()=>false});
  await assert.rejects(recordLiveAssurance(OWNER,requireAgeverifConfig(),evidence),e=>e.status===403);
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  await assert.rejects(recordLiveAssurance(OWNER,requireAgeverifConfig(),evidence),e=>e.status===503);
 }finally{globalThis.fetch=orig;restore();}
});
function res(){return {statusCode:200,setHeader(){},end(s){this.body=JSON.parse(s)}}}
test('completion consumes one-time owner state before exchange; replay cannot write',async()=>{
 const restore=withEnv(liveEnv()),orig=globalThis.fetch;let writes=0,consumes=0;
 globalThis.fetch=async url=>{
  if(url.endsWith('/auth/v1/user'))return {ok:true,json:async()=>({id:OWNER,email:'owner@example.com',confirmed_at:'2026-01-01'})};
  if(url.endsWith('/bless_ageverif_state_consume'))return {ok:true,json:async()=>++consumes===1};
  if(url.endsWith('/token'))return {ok:true,json:async()=>({token_type:'Bearer',access_token:'PRIVATE_TOKEN'})};
  if(url.endsWith('/resources'))return {ok:true,json:async()=>({resources:good()})};
  if(url.endsWith('/bless_ageverif_record_assurance')){writes++;return {ok:true,json:async()=>true}};
  throw Error('unexpected fetch '+url);
 };
 try{
  const req={method:'POST',headers:{origin:'https://blessyourheartai.live',authorization:'Bearer token'},
   body:{code:'sufficient-code',state:newState(),verified:true,attestation_digest:'FORGED'}};
  const a=res();await complete(req,a);assert.deepEqual(a.body,{ok:true,mode:'LIVE',persisted:true});
  assert.equal(a.statusCode,200);assert.equal(writes,1);
  const b=res();await complete(req,b);assert.equal(b.statusCode,403);assert.equal(writes,1);
  const c=res();await complete({...req,headers:{...req.headers,origin:'https://attacker.test'}},c);
  assert.equal(c.statusCode,403);assert.equal(writes,1);
 }finally{globalThis.fetch=orig;restore();}
});
test('sandbox marker fails before privileged persistence',async()=>{
 const restore=withEnv(liveEnv()),orig=globalThis.fetch;let writes=0;
 globalThis.fetch=async url=>{
  if(url.endsWith('/auth/v1/user'))return {ok:true,json:async()=>({id:OWNER,email:'owner@example.com',confirmed_at:'2026-01-01'})};
  if(url.endsWith('/bless_ageverif_state_consume'))return {ok:true,json:async()=>true};
  if(url.endsWith('/token'))return {ok:true,json:async()=>({token_type:'Bearer',access_token:'PRIVATE_TOKEN'})};
  if(url.endsWith('/resources'))return {ok:true,json:async()=>({resources:{...good(),assurance_level:'MOCK'}})};
  if(url.endsWith('/bless_ageverif_record_assurance')){writes++;return {ok:true,json:async()=>true}};
  throw Error('unexpected fetch');
 };
 try{const response=res();await complete({method:'POST',headers:{
   origin:'https://blessyourheartai.live',authorization:'Bearer token'},
   body:{state:newState(),code:'valid-code'}},response);
   assert.equal(response.statusCode,403);assert.equal(writes,0);
 }finally{globalThis.fetch=orig;restore();}
});
test('SQL confines write RPC to service_role and validates critical predicates',()=>{
 const sql=readFileSync(new URL('../sql/ageverif_live_assurance.sql',import.meta.url),'utf8');
 assert.match(sql,/auth\.role\(\) IS DISTINCT FROM 'service_role'/);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.bless_ageverif_record_assurance[\s\S]*FROM PUBLIC,anon,authenticated;/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.bless_ageverif_record_assurance[\s\S]*TO service_role;/);
 assert.match(sql,/p_age_threshold<18/);
 assert.match(sql,/revoked_at IS NULL OR a\.attestation_digest<>excluded\.attestation_digest/);
});

test('Gate 3A migration preserves installed provider variants and valid LEAST syntax',()=>{
 const sql=readFileSync(new URL('../sql/ageverif_live_assurance.sql',import.meta.url),'utf8');
 const allowed="('ageverif_yoti','ageverif_face_age','persona','yoti','veriff','stripe_identity','ageverif')";
 assert.equal(sql.split(allowed).length-1,2,'table constraint and eligibility reader must match');
 assert.match(sql,/\bLEAST\(p_expires_at,v_now\+interval '30 days'\)/);
 assert.doesNotMatch(sql,/pg_catalog\.least\s*\(/i);
});
