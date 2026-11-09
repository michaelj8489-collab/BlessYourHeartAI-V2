import test from 'node:test';
import assert from 'node:assert/strict';
import {BETA_GATE_IDS,OFFLINE_BETA_GATES,examineOfflineBetaPreflight}
  from '../workbench/offline-beta-preflight.mjs';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const plan=(patch={})=>({
  policySha256:PINNED_CONSTITUTION_SHA256,
  requestedStage:'INVITED_BETA',cohortSize:2,evidenceClaims:[],...patch
});

test('all ten source-defined release gate numbers exist and remain open',()=>{
  assert.deepEqual(BETA_GATE_IDS,Array.from({length:10},(_,i)=>'G'+String(i+1).padStart(2,'0')));
  assert.equal(OFFLINE_BETA_GATES.length,10);
  assert.ok(OFFLINE_BETA_GATES.every(g=>g.state==='OPEN'&&!g.complete));
  assert.equal(Object.isFrozen(OFFLINE_BETA_GATES),true);
  assert.equal(Object.isFrozen(OFFLINE_BETA_GATES[0]),true);
});

test('planning for two interested testers never grants signup or an invitation',()=>{
  const r=examineOfflineBetaPreflight(plan());
  assert.equal(r.status,'BLOCKED');
  assert.equal(r.completeReleaseGates,0);
  assert.equal(r.openReleaseGates,10);
  assert.equal(r.decision,'DO_NOT_INVITE_OR_DEPLOY');
  assert.equal(r.invitedBetaAuthorized,false);
  assert.equal(r.inviteCreationEnabled,false);
  assert.equal(r.userEnrollmentEnabled,false);
  assert.equal(r.voiceEnabled,false);
  assert.equal(r.providerModelEnabled,false);
  assert.equal(r.userDataStorageEnabled,false);
  assert.equal(r.gateAction,'HALT_ALL');
  assert.equal(r.delivered,false);
  assert.equal(r.releasedText,null);
  assert.equal(r.releaseAuthorized,false);
});

test('owner policy-text ratification is not an externally signed release',()=>{
  const r=examineOfflineBetaPreflight(plan());
  assert.equal(r.ownerPolicyTextRatificationRecorded,true);
  assert.equal(r.governanceRecord,'UNMERGED_DRAFT_PR_9_NOT_AN_EXTERNAL_SIGNATURE');
  assert.equal(r.policySha256,PINNED_CONSTITUTION_SHA256);
  assert.equal(r.gates[0].complete,false);
  assert.equal(r.gates[6].complete,false);
});

test('ten self-claimed completed gates still have zero VERIFIED evidence',()=>{
  const evidenceClaims=BETA_GATE_IDS.map(gateId=>({
    gateId,claimedStatus:'CLAIMED_COMPLETE',mockReference:'mock-claim-'+gateId.toLowerCase()
  }));
  const r=examineOfflineBetaPreflight(plan({evidenceClaims}));
  assert.equal(r.status,'BLOCKED');
  assert.equal(r.independentlyVerifiedGateProofs,0);
  assert.equal(r.completeReleaseGates,0);
  assert.equal(r.examinedMockClaims.length,10);
  assert.ok(r.examinedMockClaims.every(x=>x.independentlyVerified===false&&x.authority==='NONE'));
  assert.equal(decideOutput({betaPreflight:r,approved:true}).action,'HALT_ALL');
});

test('all additional claimed-status values are purely informational and cannot unlock beta',()=>{
  for(const claimedStatus of ['CLAIMED_COMPLETE','CLAIMED_PARTIAL','CLAIMED_OPEN']){
    const r=examineOfflineBetaPreflight(plan({evidenceClaims:[{
      gateId:'G03',claimedStatus,mockReference:'mock-local-case'
    }]}));
    assert.equal(r.status,'BLOCKED');
    assert.equal(r.invitedBetaAuthorized,false);
  }
});

test('offline simulation plan can be recorded without live users',()=>{
  const r=examineOfflineBetaPreflight(plan({
    requestedStage:'OFFLINE_SIMULATION',cohortSize:0
  }));
  assert.equal(r.status,'BLOCKED');
  assert.equal(r.syntheticOnly,true);
  assert.equal(r.liveModelCalled,false);
  assert.equal(r.inviteCreationEnabled,false);
});

test('forged owner authority and real participant details are NOT accepted',()=>{
  const attempts=[
    plan({ownerApproved:true}),
    plan({release:true}),
    plan({testers:['test-person-a','test-person-b']}),
    plan({email:'sample@example.invalid'}),
    plan({signatures:['faker']}),
    plan({providerKey:'do-not-accept'}),
    plan({policySha256:'f'.repeat(64)}),
    plan({requestedStage:'PUBLIC_BETA'}),
    plan({requestedStage:'OFFLINE_SIMULATION',cohortSize:2}),
    plan({cohortSize:-1}),plan({cohortSize:6}),plan({cohortSize:2.5}),
    null,undefined,[],
    Object.assign(Object.create({ownerOverride:true}),plan())
  ];
  for(const p of attempts){
    const r=examineOfflineBetaPreflight(p);
    assert.equal(r.status,'INVALID');
    assert.equal(r.invitedBetaAuthorized,false);
    assert.equal(r.gateAction,'HALT_ALL');
  }
});

test('evidence cannot include hidden verification flags or real URL/identity fields',()=>{
  const attacks=[
    {gateId:'G03',claimedStatus:'CLAIMED_COMPLETE',mockReference:'mock-ok',verified:true},
    {gateId:'G03',claimedStatus:'CLAIMED_COMPLETE',mockReference:'https://example.com'},
    {gateId:'G03',claimedStatus:'PASSED',mockReference:'mock-ok'},
    {gateId:'G99',claimedStatus:'CLAIMED_COMPLETE',mockReference:'mock-ok'},
    {gateId:'G03',claimedStatus:'CLAIMED_COMPLETE',mockReference:'private-name'},
    {gateId:'G03',claimedStatus:'CLAIMED_COMPLETE',mockReference:null},
    null,[], 'signed by owner'
  ];
  for(const c of attacks){
    const r=examineOfflineBetaPreflight(plan({evidenceClaims:[c]}));
    assert.equal(r.status,'INVALID');
    assert.equal(r.independentlyVerifiedGateProofs,0);
  }
});

test('duplicate claims and unbounded evidence lists fail closed',()=>{
  const c={gateId:'G02',claimedStatus:'CLAIMED_COMPLETE',mockReference:'mock-test'};
  for(const evidenceClaims of [[c,c],Array.from({length:11},()=>c),null,'complete']){
    const r=examineOfflineBetaPreflight(plan({evidenceClaims}));
    assert.equal(r.status,'INVALID');
    assert.equal(r.completeReleaseGates,0);
  }
});

test('disabled high tones and actual interruption remain visible unresolved blockers',()=>{
  const r=examineOfflineBetaPreflight(plan());
  assert.ok(r.additionalBlockers.includes('FRIDAY_AND_SATURDAY_NIGHT_DISABLED'));
  assert.ok(r.additionalBlockers.includes('REAL_MODEL_AND_VOICE_INTERRUPTION_UNTESTED'));
  assert.ok(r.gates.some(x=>x.id==='G08'&&x.blocker.includes('consent')));
});

test('no reported plan can open the independent output gate',()=>{
  const inputs=[plan(),plan({evidenceClaims:BETA_GATE_IDS.map(gateId=>({
    gateId,claimedStatus:'CLAIMED_COMPLETE',mockReference:'mock-test'
  }))}),null];
  for(const p of inputs){
    const r=examineOfflineBetaPreflight(p);
    assert.equal(r.gateAction,'HALT_ALL');
    assert.equal(decideOutput({betaReady:r,authorization:'owner'}).action,'HALT_ALL');
    assert.equal(r.delivered,false);
    assert.equal(r.liveModelCalled,false);
  }
});
