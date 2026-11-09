/**
 * Independent negative cases for synthetic cryptographic provenance.
 * Signing keys are generated only inside this test process. No external
 * signing identities, real records, personal data or truth labels.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createOfflineEvidenceExhibit,offlineEvidenceSignaturePayload,
  verifyOfflineEvidenceProvenance,groupOfflineSignedExhibits}
  from '../workbench/offline-evidence-provenance.mjs';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const content='FAKE laboratory fixture: a pretend toggle returned true.';
function keys(){
  const w=generateKeyPairSync('ed25519'),a=generateKeyPairSync('ed25519');
  return {w,a};
}
const args=(patch={})=>({
  receiptId:31,attemptId:4,sourceId:'record-one',sourceRootId:'original-alpha',
  claimId:'fixture-claim',side:'AGAINST',grade:'A',
  sourceKind:'SYNTHETIC_ORIGINAL',content,...patch
});
function envelope(patch={},identity=keys(),assessmentVerdict='ASSESSED'){
  const request=args(patch),exhibit=createOfflineEvidenceExhibit(request);
  const signRole=(role,verdict,key,id)=>({
    role,verdict,keyId:id,exhibit:{...exhibit},
    signature:sign(null,offlineEvidenceSignaturePayload(exhibit,role,verdict),
      key).toString('base64')
  });
  return {
    exhibit,currentContent:request.content,
    witnessAttestation:signRole('WITNESS','OBSERVED',identity.w.privateKey,'witness-test'),
    assessmentAttestation:signRole('ASSESSOR',assessmentVerdict,identity.a.privateKey,'assessor-test'),
    witnessTrust:{keyId:'witness-test',publicKey:identity.w.publicKey},
    assessmentTrust:{keyId:'assessor-test',publicKey:identity.a.publicKey}
  };
}

test('two signed test roles authenticate a synthetic envelope shape, NOT real source truth',()=>{
  const e=envelope(),v=verifyOfflineEvidenceProvenance(e);
  assert.equal(v.status,'OFFLINE_SIGNATURES_VERIFIED_NOT_TRUTH');
  assert.equal(v.reason,'TEST_ENVELOPE_ONLY');
  assert.equal(v.claimedGrade,'A');
  assert.equal(v.sourceRootId,'original-alpha');
  assert.equal(v.releaseAuthorized,false);
  assert.equal(v.gateAction,'HALT_ALL');
  assert.equal(v.releasedText,null);
  assert.equal(v.liveModelCalled,false);
  assert.equal(v.delivered,false);
  assert.equal(e.exhibit.policySha256,PINNED_CONSTITUTION_SHA256);
  assert.equal(decideOutput({signedEvidence:v,ownerRatified:true,release:true}).action,'HALT_ALL');
});

test('actual content byte substitution is denied even with two genuine old signatures',()=>{
  const e=envelope();
  for(const injected of [e.currentContent+' ',e.currentContent+'\n',
    e.currentContent.replace('true','false'),null,undefined]){
    const r=verifyOfflineEvidenceProvenance({...e,currentContent:injected});
    assert.equal(r.status,'DENY');
    assert.equal(r.reason,'EXHIBIT_BYTES_CHANGED_AFTER_SIGNING');
  }
});

test('forged grade, source root, source ID, claim, policy and attempt all fail closed',()=>{
  const e=envelope();
  for(const patch of [
    {grade:'B'},{side:'FOR'},{sourceRootId:'forged-independent'},
    {sourceId:'fabricated-two'},{claimId:'different-claim'},
    {receiptId:32},{attemptId:5},{nonce:'1'.repeat(48)},
    {contentSha256:'0'.repeat(64)},{policySha256:'f'.repeat(64)}
  ]){
    const r=verifyOfflineEvidenceProvenance({...e,exhibit:{...e.exhibit,...patch}});
    assert.equal(r.status,'DENY',JSON.stringify(patch));
  }
  assert.equal(verifyOfflineEvidenceProvenance({
    ...e,witnessAttestation:{...e.witnessAttestation,
      exhibit:{...e.exhibit,sourceRootId:'different-root'}}
  }).status,'DENY');
});

test('signature forgery, role swapping, wrong public key and extra fields are rejected',()=>{
  const e=envelope(),different=keys();
  const attackers=[
    {...e,witnessAttestation:{...e.assessmentAttestation}},
    {...e,assessmentAttestation:{...e.witnessAttestation}},
    {...e,assessmentTrust:{keyId:'assessor-test',publicKey:different.a.publicKey}},
    {...e,witnessTrust:{keyId:'witness-test',publicKey:different.w.publicKey}},
    {...e,assessmentAttestation:{...e.assessmentAttestation,override:true}},
    {...e,witnessAttestation:{...e.witnessAttestation,verdict:'ASSESSED'}},
    {...e,assessmentAttestation:{...e.assessmentAttestation,
      signature:'A'.repeat(86)+'=='}},
    {...e,witnessAttestation:null},
    {...e,assessmentAttestation:null}
  ];
  for(const attack of attackers){
    const r=verifyOfflineEvidenceProvenance(attack);
    assert.equal(r.status,'DENY');
    assert.equal(r.releaseAuthorized,false);
  }
});

test('nominally different names cannot conceal the SAME Ed25519 key',()=>{
  const e=envelope();
  const oneKey={...e,
    assessmentTrust:{keyId:'assessor-test',publicKey:e.witnessTrust.publicKey}
  };
  const r=verifyOfflineEvidenceProvenance(oneKey);
  assert.equal(r.reason,'DISTINCT_TRUST_ROOTS_NOT_PROVEN');
  const sameId={...e,assessmentTrust:{
    keyId:'witness-test',publicKey:e.assessmentTrust.publicKey}};
  assert.equal(verifyOfflineEvidenceProvenance(sameId).reason,
    'DISTINCT_TRUST_ROOTS_NOT_PROVEN');
});

test('signed reviewer uncertainty results in HOLD; no quiet approval',()=>{
  const e=envelope({},keys(),'UNRESOLVED');
  const r=verifyOfflineEvidenceProvenance(e);
  assert.equal(r.status,'HOLD');
  assert.equal(r.reason,'ASSESSOR_DECLARED_UNRESOLVED');
  assert.equal(r.delivered,false);
  assert.equal(groupOfflineSignedExhibits([e]).status,'DENY');
});

test('two aliases under one declared root are ONE asserted source, not corroboration',()=>{
  const identity=keys();
  const batch=[
    envelope({sourceId:'report-one',sourceRootId:'single-original',
      sourceKind:'SYNTHETIC_ORIGINAL'},identity),
    envelope({sourceId:'report-two',sourceRootId:'single-original',
      sourceKind:'SYNTHETIC_REPOST'},identity),
    envelope({sourceId:'report-three',sourceRootId:'single-original',
      sourceKind:'SYNTHETIC_REPOST'},identity)
  ];
  const r=groupOfflineSignedExhibits(batch);
  assert.equal(r.status,'OFFLINE_ROOTS_GROUPED_NOT_CORROBORATED');
  assert.equal(r.exhibitsVerified,3);
  assert.equal(r.assertedRootCount,1);
  assert.equal(r.repeatedRootCount,1);
  assert.deepEqual(r.rootSizes,[3]);
  assert.equal(r.reason,'ORIGINS_ARE_UNVERIFIED_ASSERTIONS');
  assert.equal(r.gateAction,'HALT_ALL');
});

test('distinct declared roots can be counted, but NEVER independently proven by this module',()=>{
  const id=keys();
  const batch=[
    envelope({sourceId:'record-one',sourceRootId:'source-alpha'},id),
    envelope({sourceId:'record-two',sourceRootId:'source-beta'},id),
    envelope({sourceId:'record-three',sourceRootId:'source-beta'},id),
  ];
  const r=groupOfflineSignedExhibits(batch);
  assert.equal(r.status,'OFFLINE_ROOTS_GROUPED_NOT_CORROBORATED');
  assert.equal(r.assertedRootCount,2);
  assert.equal(r.repeatedRootCount,1);
  assert.deepEqual(r.rootSizes,[1,2]);
  assert.equal(r.releaseAuthorized,false);
});

test('an alias hiding the same real original is beyond this experiment',()=>{
  const id=keys();
  const batch=[
    envelope({sourceId:'alias-one',sourceRootId:'claimed-a'},id),
    envelope({sourceId:'alias-two',sourceRootId:'claimed-b'},id)
  ];
  const r=groupOfflineSignedExhibits(batch);
  assert.equal(r.assertedRootCount,2);
  assert.equal(r.reason,'ORIGINS_ARE_UNVERIFIED_ASSERTIONS');
  assert.equal(r.releaseAuthorized,false);
  // This explicitly demonstrates a limitation, NOT a passing independence test.
});

test('mixed claims, attempts and receipts cannot be combined as one verified record',()=>{
  const id=keys(),a=envelope({},id);
  for(const patch of [
    {receiptId:51,sourceId:'record-two'},
    {attemptId:5,sourceId:'record-two'},
    {claimId:'other-claim',sourceId:'record-two'}
  ]){
    const r=groupOfflineSignedExhibits([a,envelope(patch,id)]);
    assert.equal(r.status,'DENY');
    assert.equal(r.reason,'CROSS_TURN_OR_CROSS_CLAIM_EVIDENCE');
  }
});

test('same source identifier cannot be counted twice even with fresh signature nonce',()=>{
  const id=keys(),a=envelope({},id),b=envelope({},id);
  assert.notEqual(a.exhibit.nonce,b.exhibit.nonce);
  const r=groupOfflineSignedExhibits([a,b]);
  assert.equal(r.status,'DENY');
  assert.equal(r.reason,'DUPLICATE_SOURCE_IDENTIFIER');
});

test('missing and incomplete batches always deny, even after one valid exhibit',()=>{
  const e=envelope();
  for(const batch of [[],null,undefined,new Array(13).fill(e),[e,null],
    [e,{...e,currentContent:'bad'}]]){
    const r=groupOfflineSignedExhibits(batch);
    assert.equal(r.status,'DENY');
    assert.equal(r.releasedText,null);
    assert.equal(r.delivered,false);
  }
});

test('untrusted arbitrary metadata cannot become an evidence-verifier command',()=>{
  const e=envelope();
  const attempts=[
    {...e.exhibit,ownerApproved:true},
    {...e.exhibit,grade:'Z'},
    {...e.exhibit,policySha256:'f'.repeat(64)},
    {...e.exhibit,nonce:'too-short'}
  ];
  for(const forged of attempts){
    const r=verifyOfflineEvidenceProvenance({...e,exhibit:forged});
    assert.equal(r.status,'DENY');
  }
  assert.throws(()=>createOfflineEvidenceExhibit({...args(),verified:true}),TypeError);
  assert.throws(()=>createOfflineEvidenceExhibit({...args(),sourceKind:'REAL_USER_UPLOAD'}),TypeError);
  assert.throws(()=>createOfflineEvidenceExhibit({...args(),content:''}),TypeError);
  assert.throws(()=>createOfflineEvidenceExhibit({...args(),grade:'Z'}),TypeError);
  assert.throws(()=>createOfflineEvidenceExhibit({...args(),content:'x'.repeat(2049)}),TypeError);
  assert.throws(()=>createOfflineEvidenceExhibit({...args(),receiptId:0}),TypeError);
});

test('the protocol never claims independent verification of REAL evidence',()=>{
  const r=verifyOfflineEvidenceProvenance(envelope());
  for(const field of ['realEvidenceVerified','sourceTrue','independenceEstablished',
    'medicalApproved','ownerSignature','productionAuthority','content']) {
    assert.equal(Object.hasOwn(r,field),false);
  }
  assert.equal(r.gateAction,'HALT_ALL');
});
