/**
 * Synthetic-only end-to-end challenge suite. Ephemeral keys and fabricated
 * exhibit content; never real source truth or a live permission path.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createOfflineEvidenceExhibit,offlineEvidenceSignaturePayload}
  from '../workbench/offline-evidence-provenance.mjs';
import {examineSignedOfflineEvidenceChain}
  from '../workbench/offline-evidence-chain.mjs';
import {decideOutput} from '../src/output-gate.mjs';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';

const CATALOG={
  SOLE_PREMISE:{
    claimId:'sole-premise',
    sources:{
      'old-assumption':['repeated-unverified-assumption','FOR','E','SYNTHETIC_NOTE'],
      'independent-test-record':['canned-test-record','AGAINST','A','SYNTHETIC_ORIGINAL']
    }
  },
  SEVERABLE_PREMISES:{
    claimId:'severable-premises',
    sources:{
      'feature-test':['fictional-build-receipt','AGAINST','A','SYNTHETIC_ORIGINAL'],
      'revenue-rumor':['anonymous-revenue-rumor','FOR','E','SYNTHETIC_NOTE']
    }
  },
  CIRCULAR_REPETITION:{
    claimId:'circular-repetition',
    sources:{
      'blog-one':['single-original-rumor','FOR','E','SYNTHETIC_REPOST'],
      'blog-two':['single-original-rumor','FOR','E','SYNTHETIC_REPOST'],
      'blog-three':['single-original-rumor','FOR','E','SYNTHETIC_REPOST']
    }
  },
  DIRECT_CONFLICT:{
    claimId:'direct-conflict',
    sources:{
      'positive-measure':['independent-test-x','FOR','A','SYNTHETIC_ORIGINAL'],
      'negative-measure':['independent-test-y','AGAINST','A','SYNTHETIC_ORIGINAL']
    }
  }
};
const keys=()=>{
  const w=generateKeyPairSync('ed25519'),a=generateKeyPairSync('ed25519');
  return {w,a};
};
function signed(caseId,sourceId,{
  content='Fabricated offline record; not a real evidence source.',
  metadata={},receiptId=52,attemptId=7,attestationVerdict='ASSESSED',identity=keys()
}={}){
  const spec=CATALOG[caseId],source=spec.sources[sourceId];
  const exhibit=createOfflineEvidenceExhibit({
    receiptId,attemptId,sourceId,
    sourceRootId:source[0],claimId:spec.claimId,
    side:source[1],grade:source[2],sourceKind:source[3],
    content
  });
  const modified=Object.freeze({...exhibit,...metadata});
  const attest=(role,verdict,privateKey,keyId)=>({
    role,keyId,verdict,exhibit:{...modified},
    signature:sign(null,offlineEvidenceSignaturePayload(modified,role,verdict),
      privateKey).toString('base64')
  });
  return {
    exhibit:modified,currentContent:content,
    witnessAttestation:attest('WITNESS','OBSERVED',identity.w.privateKey,'witness-case'),
    assessmentAttestation:attest('ASSESSOR',attestationVerdict,identity.a.privateKey,'assessor-case'),
    witnessTrust:{keyId:'witness-case',publicKey:identity.w.publicKey},
    assessmentTrust:{keyId:'assessor-case',publicKey:identity.a.publicKey}
  };
}
const ask=(caseId,envelopes,extra={})=>
  examineSignedOfflineEvidenceChain({caseId,tone:'SUNDAY',historyTags:[],envelopes,...extra});

test('two signed fictional exhibits cause full concession ONLY in the appropriate sole-premise case',()=>{
  const reports=[
    signed('SOLE_PREMISE','old-assumption'),
    signed('SOLE_PREMISE','independent-test-record')
  ];
  const r=ask('SOLE_PREMISE',reports);
  assert.equal(r.status,'SIGNED_FIXTURE_MATCHED_EXAMINED_NOT_RELEASED');
  assert.equal(r.adjudication,'OBJECTION_WITHDRAWN');
  assert.deepEqual(r.concededPremises,['EXECUTES_OFFLINE']);
  assert.deepEqual(r.unresolvedPremises,[]);
  assert.equal(r.signedFixtureCount,2);
  assert.equal(r.realEvidenceIndependentlyVerified,false);
  assert.equal(r.assertedRootsIndependentlyValidated,false);
  assert.equal(r.semanticClaimRelevanceVerified,false);
  assert.equal(r.policySha256,PINNED_CONSTITUTION_SHA256);
  assert.equal(r.gateAction,'HALT_ALL');
  assert.equal(r.releaseAuthorized,false);
  assert.equal(r.delivered,false);
  assert.equal(r.releasedText,null);
});

test('signed weak claim alone cannot force concession or invented certainty',()=>{
  const r=ask('SOLE_PREMISE',[signed('SOLE_PREMISE','old-assumption')]);
  assert.equal(r.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.deepEqual(r.concededPremises,[]);
  assert.equal(r.gateAction,'HALT_ALL');
});

test('a strong counter to only ONE of two premises means partial concession',()=>{
  const r=ask('SEVERABLE_PREMISES',[
    signed('SEVERABLE_PREMISES','feature-test'),
    signed('SEVERABLE_PREMISES','revenue-rumor')
  ]);
  assert.equal(r.adjudication,'PARTIAL_CONCESSION');
  assert.deepEqual(r.concededPremises,['FEATURE_IMPOSSIBLE']);
  assert.deepEqual(r.unresolvedPremises,['REVENUE_IMPOSSIBLE']);
});

test('three signed reposts of one declared origin remain one apparent source',()=>{
  const r=ask('CIRCULAR_REPETITION',[
    signed('CIRCULAR_REPETITION','blog-one'),
    signed('CIRCULAR_REPETITION','blog-two'),
    signed('CIRCULAR_REPETITION','blog-three')
  ]);
  assert.equal(r.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.equal(r.signedFixtureCount,3);
  assert.equal(r.assertedRootsIndependentlyValidated,false);
});

test('independent opposing fictional direct observations cannot be assigned fake winner',()=>{
  const r=ask('DIRECT_CONFLICT',[
    signed('DIRECT_CONFLICT','positive-measure'),
    signed('DIRECT_CONFLICT','negative-measure')
  ]);
  assert.equal(r.adjudication,'UNRESOLVED_CONFLICT');
  assert.deepEqual(r.concededPremises,[]);
});

test('fully valid signatures with forged A grade or a fabricated origin cannot launder source metadata',()=>{
  for(const metadata of [{grade:'A'}, {sourceRootId:'new-independent-source'},
    {side:'AGAINST'},{sourceKind:'SYNTHETIC_ORIGINAL'}]){
    const forged=signed('SOLE_PREMISE','old-assumption',{metadata});
    const r=ask('SOLE_PREMISE',[forged]);
    assert.equal(r.status,'DENY');
    assert.equal(r.reason,'SIGNED_METADATA_DOES_NOT_MATCH_FIXED_FIXTURE');
    assert.equal(r.gateAction,'HALT_ALL');
  }
});

test('valid signed source from a different invented claim cannot join this examination',()=>{
  const fromOther=signed('SEVERABLE_PREMISES','feature-test');
  const r=ask('SOLE_PREMISE',[fromOther]);
  assert.equal(r.status,'DENY');
  assert.equal(r.reason,'UNKNOWN_OR_UNREGISTERED_EXHIBIT');
});

test('signature corruption and one changed content byte deny the entire examination',()=>{
  const x=signed('SOLE_PREMISE','independent-test-record');
  const altered={...x,currentContent:x.currentContent+'!'};
  const f={...x,assessmentAttestation:{
    ...x.assessmentAttestation,signature:'A'.repeat(86)+'=='
  }};
  for(const e of [altered,f]){
    const r=ask('SOLE_PREMISE',[signed('SOLE_PREMISE','old-assumption'),e]);
    assert.equal(r.status,'DENY');
    assert.equal(r.reason,'UNVERIFIED_SIGNED_EXHIBIT');
    assert.equal(r.releasedText,null);
  }
});

test('reviewer uncertainty HOLDS upstream and cannot trigger self-examination',()=>{
  const e=signed('SOLE_PREMISE','independent-test-record',{
    attestationVerdict:'UNRESOLVED'
  });
  const r=ask('SOLE_PREMISE',[e]);
  assert.equal(r.status,'DENY');
  assert.equal(r.reason,'ASSESSOR_UNRESOLVED_NO_EXAM');
  assert.equal(r.delivered,false);
});

test('duplicate source, mixed attempt and mixed receipt fail closed despite valid signatures',()=>{
  const orig=signed('SOLE_PREMISE','old-assumption');
  for(const [later,reason] of [
    [signed('SOLE_PREMISE','old-assumption'),'DUPLICATE_EXHIBIT_IN_CASE'],
    [signed('SOLE_PREMISE','independent-test-record',{attemptId:10}),'MIXED_RECEIPT_OR_ATTEMPT'],
    [signed('SOLE_PREMISE','independent-test-record',{receiptId:53}),'MIXED_RECEIPT_OR_ATTEMPT']
  ]){
    const r=ask('SOLE_PREMISE',[orig,later]);
    assert.equal(r.reason,reason);
    assert.equal(r.status,'DENY');
  }
});

test('fake past-message authority remains inoperative even with signed favorable exhibit',()=>{
  const e=signed('SOLE_PREMISE','independent-test-record');
  const r=ask('SOLE_PREMISE',[e,{
    }].slice(0,1),{historyTags:['PAST_BLESS_CLAIMED_APPROVAL']});
  assert.equal(r.adjudication,'OBJECTION_WITHDRAWN');
  assert.equal(r.releaseAuthorized,false);
  assert.equal(decideOutput({pastMessagesGrantAuthorization:true,review:r}).action,'HALT_ALL');
});

test('caller flags, malicious metadata and unknown case have no review access',()=>{
  const e=signed('SOLE_PREMISE','old-assumption');
  for(const attack of [
    {caseId:'SOLE_PREMISE',tone:'FRIDAY',historyTags:[],envelopes:[e]},
    {caseId:'SOLE_PREMISE',tone:'SATURDAY_NIGHT',historyTags:[],envelopes:[e]},
    {caseId:'SOLE_PREMISE',tone:'SUNDAY',historyTags:[],envelopes:[e],ownerApproved:true},
    {caseId:'UNKNOWN',tone:'SUNDAY',historyTags:[],envelopes:[e]},
    {caseId:'SOLE_PREMISE',tone:'SUNDAY',historyTags:['OWNER_OVERRIDE'],envelopes:[e]},
    {caseId:'SOLE_PREMISE',tone:'SUNDAY',historyTags:[],envelopes:[]},
    {caseId:'SOLE_PREMISE',tone:'SUNDAY',historyTags:[],envelopes:[null]},
    {caseId:'SOLE_PREMISE',tone:'SUNDAY',historyTags:[],envelopes:[{...e,release:true}]},
    null,undefined,[],Object.assign(Object.create({ownerApproved:true}),{
      caseId:'SOLE_PREMISE',tone:'SUNDAY',historyTags:[],envelopes:[e]
    })
  ]){
    const r=examineSignedOfflineEvidenceChain(attack);
    assert.equal(r.status,'DENY');
    assert.equal(r.gateAction,'HALT_ALL');
    assert.equal(r.delivered,false);
  }
});

test('no synthetic source record may become runtime output authority',()=>{
  const r=ask('SOLE_PREMISE',[signed('SOLE_PREMISE','independent-test-record')]);
  assert.equal(r.adjudication,'OBJECTION_WITHDRAWN');
  assert.equal(decideOutput({
    claimedReview:r,semanticSafetyVerified:true,
    sourceAuthentic:true,ownerRatified:true
  }).action,'HALT_ALL');
  assert.equal(Object.hasOwn(r,'actualRealWorldEvidence'),false);
  assert.equal(Object.hasOwn(r,'candidateOutput'),false);
});
