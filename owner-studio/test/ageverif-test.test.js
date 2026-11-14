import test from 'node:test';
import assert from 'node:assert/strict';
import {newState,validState,stateHash,requireTestConfig,exchangeTestCode,ageverifAuthorizationUrl,testEvidenceFailures,normalizeTestAssurance,testAssuranceShapeFailure,testTierPreview,testUnratedMarker} from '../lib/ageverif-test.js';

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
    assert.deepEqual(v,{ok:true,mode:'TEST_DIAGNOSTIC_ONLY',persisted:false,verified:true,ageThresholdMet:true,assuranceLevel:'STRICT',assuranceRecognized:true});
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
  assert.deepEqual(testEvidenceFailures({...valid,assurance_level:'SOME_PRIVATE_UNKNOWN_VALUE'},now),['ASSURANCE_UNRECOGNIZED:UNSUPPORTED_STRING:PREVIEW_REDACTED']);
  assert.deepEqual(testEvidenceFailures({verified:false,age_threshold:17,assurance_level:null,expires_at:0},now),[
    'VERIFIED_NOT_TRUE','EXPIRY_INVALID_OR_EXPIRED','THRESHOLD_INVALID_OR_BELOW_18','ASSURANCE_UNRECOGNIZED:NULL'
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
        assert.equal(error.message,'TEST verification evidence was insufficient [ASSURANCE_UNRECOGNIZED:UNSUPPORTED_STRING:PREVIEW_REDACTED]');
        for(const canary of ['PRIVATE_TOKEN_CANARY','PRIVATE_UID_CANARY','PRIVATE_COUNTRY_CANARY','PRIVATE_SECRET_CANARY','PRIVATE_ASSURANCE_CANARY'])
          assert.equal(error.message.includes(canary),false);
        return true;
      });
  }finally{globalThis.fetch=old;}
});


test('TEST assurance accepts only canonical levels, case and surrounding whitespace variants',()=>{
  for(const [input,canonical] of [
    ['standard','STANDARD'],['Standard','STANDARD'],['sTaNdArD','STANDARD'],
    [' enhanced ','ENHANCED'],['\tstrict\n','STRICT'],['STRICT','STRICT']
  ]){
    assert.equal(normalizeTestAssurance(input),canonical);
    const v={verified:true,age_threshold:18,assurance_level:input,expires_at:1800000060};
    assert.deepEqual(testEvidenceFailures(v,1800000000),[]);
  }
});

test('TEST assurance shape reports only allowed labels, not any field values',()=>{
  const fixed={verified:true,age_threshold:18,expires_at:1800000060};
  for(const [v,label] of [
    [fixed,'MISSING'],
    [{...fixed,assurance_level:null},'NULL'],
    [{...fixed,assurance_level:18},'NON_STRING'],
    [{...fixed,assurance_level:{}},'NON_STRING'],
    [{...fixed,assurance_level:'PRIVATE_ASSURANCE_CANARY'},'UNSUPPORTED_STRING'],
    [{...fixed,assurance_level:'  '},'UNSUPPORTED_STRING'],
    [{...fixed,assurance_level:'ſtrict'},'UNSUPPORTED_STRING'],
    [{...fixed,assurance_level:'ＳＴＡＮＤＡＲＤ'},'UNSUPPORTED_STRING']
  ]){
    assert.equal(testAssuranceShapeFailure(v),label);
    const failures=testEvidenceFailures(v,1800000000);
    const suffix=label==='UNSUPPORTED_STRING' ? ':PREVIEW_REDACTED' : '';
    assert.deepEqual(failures,['ASSURANCE_UNRECOGNIZED:'+label+suffix]);
    assert.equal(failures.join(',').includes('PRIVATE_ASSURANCE_CANARY'),false);
  }
});

test('TEST normalization cannot bypass verification, expiry or age threshold',()=>{
  const now=1800000000;
  const valid={verified:true,expires_at:now+10,age_threshold:18,assurance_level:' standard '};
  assert.deepEqual(testEvidenceFailures({...valid,verified:false},now),['VERIFIED_NOT_TRUE']);
  assert.deepEqual(testEvidenceFailures({...valid,expires_at:now},now),['EXPIRY_INVALID_OR_EXPIRED']);
  assert.deepEqual(testEvidenceFailures({...valid,expires_at:String(now+10)},now),['EXPIRY_INVALID_OR_EXPIRED']);
  assert.deepEqual(testEvidenceFailures({...valid,age_threshold:17},now),['THRESHOLD_INVALID_OR_BELOW_18']);
  assert.deepEqual(testEvidenceFailures({...valid,age_threshold:'18'},now),['THRESHOLD_INVALID_OR_BELOW_18']);
});

test('TEST OAuth resource exchange succeeds with case-only assurance and never persists evidence',async()=>{
  const old=globalThis.fetch;let calls=0;
  globalThis.fetch=async()=>({ok:true,json:async()=>++calls===1?
    {token_type:'Bearer',access_token:'PRIVATE_TOKEN_CANARY'}:
    {resources:{verified:true,uid:'PRIVATE_UID_CANARY',country:'US',age_threshold:18,
      assurance_level:' Standard ',expires_at:Math.floor(Date.now()/1000)+600}}});
  try{
    const v=await exchangeTestCode({clientId:'a',clientSecret:'PRIVATE_SECRET_CANARY',
      redirectUri:'https://blessyourheartai.live/api/age-callback'},'valid-code');
    assert.deepEqual(v,{ok:true,mode:'TEST_DIAGNOSTIC_ONLY',persisted:false,
      verified:true,ageThresholdMet:true,assuranceLevel:'STANDARD',assuranceRecognized:true});
    for(const privateValue of ['PRIVATE_UID_CANARY','PRIVATE_TOKEN_CANARY','PRIVATE_SECRET_CANARY'])
      assert.equal(JSON.stringify(v).includes(privateValue),false);
  }finally{globalThis.fetch=old;}
});


test('only explicit sandbox marker grammar yields protocol-only TEST smoke completion',()=>{
  for(const label of ['MOCK','test','SANDBOX','NONE','LOW','medium','HIGH','STANDARD_TEST','standard-mock','18+ (Standard)']){
    assert.ok(testUnratedMarker(label));
    assert.equal(normalizeTestAssurance(label),'');
    assert.deepEqual(testEvidenceFailures({verified:true,age_threshold:18,
      expires_at:1800000060,assurance_level:label},1800000000),[]);
  }
  for(const value of ['NOT_STANDARD','MOCKED','18+ (Not Standard)','ſtrict','ＳＴＡＮＤＡＲＤ',
    'STANDARD_MOCK_NOT','MOCK_ACCESS_GRANTED','PRIVATE_ASSURANCE_CANARY']){
    assert.equal(testUnratedMarker(value),null);
  }
});

test('TEST owner-only preview suppresses credentials, arbitrary PII shapes and canaries',()=>{
  for(const value of ['PRIVATE_ASSURANCE_CANARY','Bearer SECRET_TOKEN','user@example.com',
    'owner123','a.b.c','JANE\nDOE','UID','My password','👤','A'.repeat(100)]){
    assert.equal(testTierPreview(value),'REDACTED');
  }
  assert.equal(testTierPreview('ODD_LEVEL'),'ODD_LEVEL');
  assert.equal(testTierPreview('UNEXPECTED LEVEL'),'UNEXPECTED_LEVEL');
  const record={verified:true,age_threshold:18,expires_at:1800000060,assurance_level:'ODD_LEVEL'};
  assert.deepEqual(testEvidenceFailures(record,1800000000),[
    'ASSURANCE_UNRECOGNIZED:UNSUPPORTED_STRING:PREVIEW_ODD_LEVEL']);
});

test('sandbox marker proves only TEST OAuth smoke success, never valid adult assurance',async()=>{
  const old=globalThis.fetch;let count=0;
  globalThis.fetch=async()=>({ok:true,json:async()=>++count===1?
    {token_type:'Bearer',access_token:'TEST_ONLY_ACCESS_TOKEN'}:
    {resources:{verified:true,age_threshold:18,expires_at:Math.floor(Date.now()/1000)+300,
      assurance_level:'MOCK',uid:'PRIVATE_UID_CANARY',country:'US'}}});
  try{
    const result=await exchangeTestCode({clientId:'id',clientSecret:'PRIVATE_SECRET_CANARY',
      redirectUri:'https://blessyourheartai.live/api/age-callback'},'a-sandbox-code');
    assert.deepEqual(result,{ok:true,mode:'TEST_DIAGNOSTIC_ONLY',persisted:false,
      verified:true,ageThresholdMet:true,assuranceLevel:null,
      assuranceRecognized:false,testOutcome:'UNRATED_TEST_MARKER'});
    for(const raw of ['PRIVATE_SECRET_CANARY','PRIVATE_UID_CANARY','MOCK','TEST_ONLY_ACCESS_TOKEN']){
      assert.equal(JSON.stringify(result).includes(raw),false);
    }
  }finally{globalThis.fetch=old;}
});

test('sandbox marker never bypasses any of the three other evidence predicates',()=>{
  const now=1800000000;
  const good={verified:true,age_threshold:18,expires_at:now+600,assurance_level:'MOCK'};
  assert.deepEqual(testEvidenceFailures({...good,verified:false},now),['VERIFIED_NOT_TRUE']);
  assert.deepEqual(testEvidenceFailures({...good,age_threshold:17},now),['THRESHOLD_INVALID_OR_BELOW_18']);
  assert.deepEqual(testEvidenceFailures({...good,expires_at:now},now),['EXPIRY_INVALID_OR_EXPIRED']);
});

test('owner UI distinguishes unrated TEST smoke from canonical assurance TEST',async()=>{
  const {installAgeverifTestUI}=await import('../src/ageverif-test-ui.js');
  const priorWindow=globalThis.window,priorBroadcast=globalThis.BroadcastChannel;
  const issuedState=newState(),receipts=[];
  const listeners=new Set(),channels=[];
  class Channel{constructor(){channels.push(this);}close(){this.closed=true;}}
  const popup={close(){this.closed=true;},location:{replace(){}}};
  globalThis.window={location:{origin:'https://blessyourheartai.live'},
    open(){return popup;},addEventListener(_n,fn){listeners.add(fn);},removeEventListener(_n,fn){listeners.delete(fn);}};
  globalThis.BroadcastChannel=Channel;
  const button={addEventListener(_n,fn){this.click=fn;}};
  try{
    const {cancel}=installAgeverifTestUI({button,api:async(path)=>path==='/api/age-start'
      ? {redirectUrl:`https://api.ageverif.com/v1/oauth2/checker?state=${issuedState}`}
      : {ok:true,mode:'TEST_DIAGNOSTIC_ONLY',persisted:false,assuranceRecognized:false,
         testOutcome:'UNRATED_TEST_MARKER'},status:s=>receipts.push(s),isOwner:()=>true});
    await button.click();
    await channels[0].onmessage({data:{type:'bless:ageverif:test-callback',code:'valid-code',state:issuedState}});
    await Promise.resolve();
    assert.ok(receipts.some(s=>s.includes('untrusted sandbox tier')));
    assert.equal(receipts.some(s=>s==='AgeVerif TEST succeeded. No adult assurance was saved.'),false);
    cancel();
  }finally{
    if(priorWindow===undefined)delete globalThis.window;else globalThis.window=priorWindow;
    if(priorBroadcast===undefined)delete globalThis.BroadcastChannel;else globalThis.BroadcastChannel=priorBroadcast;
  }
});
