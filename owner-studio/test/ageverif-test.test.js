import test from 'node:test';
import assert from 'node:assert/strict';
import {newState,validState,stateHash,requireTestConfig,exchangeTestCode,ageverifAuthorizationUrl,testEvidenceFailures} from '../lib/ageverif-test.js';

test('state is high-entropy, hash-only and correct shape',()=>{
  const a=newState(),b=newState();
  assert.ok(validState(a));assert.notEqual(a,b);
  assert.match(stateHash(a),/^[a-f0-9]{64}$/);
  assert.equal(validState('bad'),false);
});
test('TEST-only configuration fail-closed',()=>{
  const before={...process.env};
  try{
    process.env.AGEVERIF_ENV='live';
    assert.throws(()=>requireTestConfig(),/TEST-only/);
    process.env.AGEVERIF_ENV='test';
    process.env.AGEVERIF_CLIENT_ID='id';
    process.env.AGEVERIF_CLIENT_SECRET='secret';
    process.env.AGEVERIF_REDIRECT_URI='https://blessyourheartai.live/api/age-callback';
    assert.equal(requireTestConfig().clientId,'id');
  }finally{for(const x of ['AGEVERIF_ENV','AGEVERIF_CLIENT_ID','AGEVERIF_CLIENT_SECRET','AGEVERIF_REDIRECT_URI']){
    if(before[x]===undefined)delete process.env[x];else process.env[x]=before[x];
  }}
});
test('auth URL uses official provider origin and exact callback',()=>{
  const u=new URL(ageverifAuthorizationUrl('testId','https://blessyourheartai.live/api/age-callback',newState()));
  assert.equal(u.origin,'https://api.ageverif.com');
  assert.equal(u.pathname,'/v1/oauth2/checker');
  assert.equal(u.searchParams.get('scope'),'read');
});
test('TEST resource diagnostics do not expose identifier, country, token or raw resource',async()=>{
  const old=globalThis.fetch;let calls=0;
  globalThis.fetch=async(url)=>{
    calls++;
    return {ok:true,json:async()=>calls===1?{token_type:'Bearer',access_token:'REDACTED_ACCESS_TOKEN'}:
      {resources:{verified:true,uid:'secret-visitor-id',country:'US',country_subdivision:'US-GA',
        age_threshold:18,assurance_level:'STRICT',expires_at:Math.floor(Date.now()/1000)+1000}}};
  };
  try{
    const v=await exchangeTestCode({clientId:'test',clientSecret:'TEST_SECRET',redirectUri:'https://blessyourheartai.live/api/age-callback'},'sufficient-code');
    assert.deepEqual(v,{ok:true,mode:'TEST_DIAGNOSTIC_ONLY',persisted:false,verified:true,ageThresholdMet:true,assuranceLevel:'STRICT'});
    assert.equal(JSON.stringify(v).includes('secret-visitor-id'),false);
    assert.equal(JSON.stringify(v).includes('REDACTED_ACCESS_TOKEN'),false);
  }finally{globalThis.fetch=old;}
});
test('under-threshold resource fails closed',async()=>{
  const old=globalThis.fetch;let calls=0;
  globalThis.fetch=async()=>({ok:true,json:async()=>++calls===1?
    {token_type:'Bearer',access_token:'token'}:
    {resources:{verified:true,age_threshold:16,assurance_level:'STRICT',expires_at:Math.floor(Date.now()/1000)+1000}}});
  try{await assert.rejects(exchangeTestCode({clientId:'a',clientSecret:'b',redirectUri:'https://blessyourheartai.live/api/age-callback'},'sufficient-code'),/insufficient/);}
  finally{globalThis.fetch=old;}
});

// Regression: diagnostics only expose allowlisted field failures, not provider values.
test('diagnostics preserve existing four fail-closed evidence criteria',()=>{
  const now=1800000000;
  const valid={verified:true,age_threshold:18,assurance_level:'STRICT',expires_at:now+60,
    uid:'PRIVATE_UID_CANARY',country:'PRIVATE_COUNTRY_CANARY'};
  assert.deepEqual(testEvidenceFailures(valid,now),[]);
  assert.deepEqual(testEvidenceFailures(null,now),['RESOURCES_NOT_OBJECT']);
  assert.deepEqual(testEvidenceFailures({...valid,verified:false},now),['VERIFIED_NOT_TRUE']);
  assert.deepEqual(testEvidenceFailures({...valid,expires_at:now},now),['EXPIRY_INVALID_OR_EXPIRED']);
  assert.deepEqual(testEvidenceFailures({...valid,expires_at:String(now+60)},now),['EXPIRY_INVALID_OR_EXPIRED']);
  assert.deepEqual(testEvidenceFailures({...valid,age_threshold:17},now),['THRESHOLD_INVALID_OR_BELOW_18']);
  assert.deepEqual(testEvidenceFailures({...valid,assurance_level:'SOME_PRIVATE_UNKNOWN_VALUE'},now),['ASSURANCE_UNRECOGNIZED']);
  assert.deepEqual(testEvidenceFailures({verified:false,age_threshold:17,assurance_level:null,expires_at:0},now),[
    'VERIFIED_NOT_TRUE','EXPIRY_INVALID_OR_EXPIRED','THRESHOLD_INVALID_OR_BELOW_18','ASSURANCE_UNRECOGNIZED'
  ]);
});

test('real exchange failure returns only fixed diagnostic codes, no sensitive source values',async()=>{
  const old=globalThis.fetch;let calls=0;
  globalThis.fetch=async()=>({ok:true,json:async()=>++calls===1?
    {token_type:'Bearer',access_token:'PRIVATE_TOKEN_CANARY'}:
    {resources:{verified:true,age_threshold:18,assurance_level:'PRIVATE_ASSURANCE_CANARY',
      expires_at:Math.floor(Date.now()/1000)+300,uid:'PRIVATE_UID_CANARY',country:'PRIVATE_COUNTRY_CANARY'}}});
  try{
    await assert.rejects(
      exchangeTestCode({clientId:'a',clientSecret:'PRIVATE_SECRET_CANARY',redirectUri:'https://blessyourheartai.live/api/age-callback'},'valid-code'),
      error=>{
        assert.equal(error.status,403);
        assert.equal(error.message,'TEST verification evidence was insufficient [ASSURANCE_UNRECOGNIZED]');
        for(const canary of ['PRIVATE_TOKEN_CANARY','PRIVATE_UID_CANARY','PRIVATE_COUNTRY_CANARY','PRIVATE_SECRET_CANARY','PRIVATE_ASSURANCE_CANARY'])
          assert.equal(error.message.includes(canary),false);
        return true;
      });
  }finally{globalThis.fetch=old;}
});
