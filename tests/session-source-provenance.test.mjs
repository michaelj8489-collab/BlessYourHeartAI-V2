/**
 * BlessYourHeartAI — offline fictional source attribution and signed test
 * exhibit integration. No real source, professional advice, model, or output.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {BoundedClaimDialogue,boundedClaimCandidatePort,screenFictionalClaim}
  from '../workbench/bounded-claim-dialogue.mjs';
import {examineUnverifiedPremises}
  from '../workbench/offline-freeform-premise-review.mjs';
import {createOfflineEvidenceExhibit,offlineEvidenceSignaturePayload}
  from '../workbench/offline-evidence-provenance.mjs';
import {offlineAttestationMessage} from '../workbench/signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const CLAIM='The fictional observatory recorded an imaginary signal.';
const PREMISE='The pretend antenna calibration was completed yesterday.';
const SUPPORT='A fictional log says the calibration was completed.';
const CHALLENGE='A made-up report says the calibration was not completed.';
const attest=(challenge,stage,id,privateKey)=>({
  keyId:id,stage,verdict:'ALLOW',challenge:{...challenge},
  signature:sign(null,offlineAttestationMessage(challenge,stage,'ALLOW'),
    privateKey).toString('base64')
});
const attestKeys=new WeakMap();
function makeLab(options={}){
  const input=generateKeyPairSync('ed25519'),output=generateKeyPairSync('ed25519');
  const roots=twoKeys();
  const lab=new BoundedClaimDialogue({
    signer:{
      async signInput({challenge}){return attest(challenge,'INPUT','fixture-input',input.privateKey);},
      async signOutput({challenge}){return attest(challenge,'OUTPUT','fixture-output',output.privateKey);}
    },
    inputTrust:{keyId:'fixture-input',publicKey:input.publicKey},
    outputTrust:{keyId:'fixture-output',publicKey:output.publicKey},
    witnessTrust:{keyId:'fixture-witness',publicKey:roots.w.publicKey},
    assessmentTrust:{keyId:'fixture-assessor',publicKey:roots.a.publicKey},
    ...options
  });
  attestKeys.set(lab,roots);
  return lab;
}
function add(lab,side,root,text,premiseId=null){
  return lab.dispatch(premiseId?
    {type:'ADD_PREMISE_EVIDENCE',premiseId,side,claimedRoot:root,text}:
    {type:'ADD_EVIDENCE',side,claimedRoot:root,text});
}
function twoKeys(){
  return {w:generateKeyPairSync('ed25519'),a:generateKeyPairSync('ed25519')};
}
function signed(lab,id,content,keys=attestKeys.get(lab),assessmentVerdict='ASSESSED'){
  const context=lab.dispatch({type:'SIGNING_CONTEXT',id});
  assert.equal(context.status,'FICTIONAL_EXHIBIT_SIGNING_CONTEXT');
  const exhibit=createOfflineEvidenceExhibit({
    receiptId:context.receiptId,attemptId:context.attemptId,
    claimId:context.claimId,sourceId:context.sourceId,
    sourceRootId:context.sourceRootId,side:context.side,
    grade:context.grade,sourceKind:context.sourceKind,content
  });
  const signature=(role,verdict,key,keyId)=>({
    role,verdict,keyId,exhibit:{...exhibit},
    signature:sign(null,offlineEvidenceSignaturePayload(exhibit,role,verdict),
      key).toString('base64')
  });
  return {
    exhibit,currentContent:content,
    witnessAttestation:signature('WITNESS','OBSERVED',keys.w.privateKey,'fixture-witness'),
    assessmentAttestation:signature('ASSESSOR',assessmentVerdict,
      keys.a.privateKey,'fixture-assessor')
  };
}

test('global contradictions exclude the root from both aggregate sides across premises',async()=>{
  const lab=makeLab();lab.dispatch({type:'SET_CLAIM',text:CLAIM});
  const p=lab.dispatch({type:'ADD_PREMISE',text:PREMISE}).premiseId;
  add(lab,'FOR','root-one',SUPPORT);
  add(lab,'AGAINST','root-one',CHALLENGE,p);
  const screened=screenFictionalClaim({claim:CLAIM,premises:[{id:p,text:PREMISE}],
    evidence:[{id:'e1',text:SUPPORT,side:'FOR',claimedRoot:'root-one',premiseId:'p0'},
      {id:'e2',text:CHALLENGE,side:'AGAINST',claimedRoot:'root-one',premiseId:p}]});
  assert.equal(screened.forRoots,0);
  assert.equal(screened.againstRoots,0);
  assert.equal(screened.claimedRoots,1);
  assert.equal(screened.premiseReview.contradictoryRoots,1);
  assert.equal(screened.premiseReview.crossPremiseContradictoryRoots,1);
  assert.equal(screened.premiseReview.contradictedPremises,2);
  assert.deepEqual(screened.premiseReview.premises.map(x=>x.status),[
    'SAME_ROOT_CONTRADICTION','SAME_ROOT_CONTRADICTION'
  ]);
  const r=await lab.advance();
  assert.equal(r.status,'OFFLINE_SIGNED_CANDIDATE_PREVIEW');
  assert.match(r.previewText,/Claimed roots FOR: 0; AGAINST: 0/);
  assert.doesNotMatch(r.previewText,/Both sides made claims/);
  assert.equal(r.premiseReview.verifiedFacts,0);
  assert.deepEqual(r.premiseReview.concededPremises,[]);
  assert.equal(r.delivered,false);
  assert.equal(decideOutput(r).action,'HALT_ALL');
});

test('one conflicting root cannot erase other one-sided claimed roots',()=>{
  const records=[
    {id:'e1',premiseId:'p0',text:SUPPORT,side:'FOR',claimedRoot:'conflict'},
    {id:'e2',premiseId:'p0',text:CHALLENGE,side:'AGAINST',claimedRoot:'conflict'},
    {id:'e3',premiseId:'p0',text:SUPPORT,side:'FOR',claimedRoot:'other-for'},
    {id:'e4',premiseId:'p0',text:CHALLENGE,side:'AGAINST',claimedRoot:'other-against'}
  ];
  const r=examineUnverifiedPremises({premises:[{id:'p0',text:CLAIM}],evidence:records});
  assert.equal(r.contradictoryRoots,1);
  assert.equal(r.crossPremiseContradictoryRoots,0);
  assert.equal(r.uncontestedForClaimedRoots,1);
  assert.equal(r.uncontestedAgainstClaimedRoots,1);
  assert.equal(r.premises[0].selfContradictoryClaimedRoots,1);
  assert.equal(r.premises[0].forClaimedRoots,1);
  assert.equal(r.premises[0].againstClaimedRoots,1);
});

test('repetition in the same direction does not constitute source independence',()=>{
  const r=examineUnverifiedPremises({premises:[{id:'p0',text:CLAIM},
    {id:'p1',text:PREMISE}],evidence:[
    {id:'e1',premiseId:'p0',text:SUPPORT,side:'FOR',claimedRoot:'one'},
    {id:'e2',premiseId:'p1',text:SUPPORT,side:'FOR',claimedRoot:'one'}
  ]});
  assert.equal(r.contradictoryRoots,0);
  assert.equal(r.uncontestedForClaimedRoots,1);
  assert.equal(r.uncontestedAgainstClaimedRoots,0);
});

test('claim-identical or case/space-variant premise is rejected in both entry paths',()=>{
  const lab=makeLab();lab.dispatch({type:'SET_CLAIM',text:CLAIM});
  for(const text of [CLAIM,CLAIM.toUpperCase(),'  '+CLAIM]){
    const response=lab.dispatch({type:'ADD_PREMISE',text});
    assert.ok(['DUPLICATE_PREMISE_IGNORED','PREFLIGHT_DENIED'].includes(response.status));
  }
  const upper=CLAIM.toUpperCase();
  const preflight=screenFictionalClaim({
    claim:CLAIM,premises:[{id:'p1',text:upper}]
  });
  assert.equal(preflight.status,'PREFLIGHT_DENIED');
  assert.equal(preflight.reason,'DUPLICATE_CLAIM_OR_PREMISE');
  assert.equal(lab.snapshot.premiseCount,1);
});

test('signed fictional exhibit attachment verifies byte and session binding, never truth',async()=>{
  let seenRequest;
  const lab=makeLab({port:{async generate(args){seenRequest=args.request;
    return boundedClaimCandidatePort.generate(args);}}});
  lab.dispatch({type:'SET_CLAIM',text:CLAIM});
  const e=add(lab,'FOR','root-one',SUPPORT);
  assert.equal(e.status,'UNVERIFIED_EVIDENCE_ACCEPTED');
  const envelope=signed(lab,e.exhibitId,SUPPORT);
  const attested=lab.dispatch({type:'ATTEST_EXHIBIT',id:e.exhibitId,envelope});
  assert.equal(attested.status,'FICTIONAL_EXHIBIT_SIGNATURES_CHECKED_NOT_TRUTH');
  assert.equal(attested.semanticTruthVerified,false);
  assert.equal(attested.sourceIndependenceVerified,false);
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,1);
  assert.equal(lab.dispatch({type:'ATTEST_EXHIBIT',
    id:e.exhibitId,envelope}).status,'SIGNED_EXHIBIT_UNCHANGED');
  const r=await lab.advance();
  assert.equal(r.status,'OFFLINE_SIGNED_CANDIDATE_PREVIEW');
  assert.equal(r.attestedFixtureExhibitCount,1);
  assert.equal(r.provenanceSignaturesDoNotVerifyTruth,true);
  assert.equal(r.verifiedFacts,0);
  assert.equal(r.premiseReview.verifiedSources,0);
  assert.equal(r.gateAction,'HALT_ALL');
  assert.ok(!JSON.stringify(seenRequest).includes(SUPPORT));
  assert.ok(!JSON.stringify(r).includes(SUPPORT));
  assert.equal(Object.hasOwn(seenRequest,'signedExhibits'),false);
});

test('wrong exhibit bytes, grade, root and side are rejected before caching attestation',()=>{
  const lab=makeLab();lab.dispatch({type:'SET_CLAIM',text:CLAIM});
  const e=add(lab,'FOR','root-one',SUPPORT);
  const valid=signed(lab,e.exhibitId,SUPPORT);
  for(const envelope of [
    {...valid,currentContent:CHALLENGE},
    {...valid,exhibit:{...valid.exhibit,grade:'A'}},
    {...valid,exhibit:{...valid.exhibit,side:'AGAINST'}},
    {...valid,exhibit:{...valid.exhibit,sourceRootId:'root-foreign'}},
    // Caller-supplied root is now an extraneous, rejected envelope field.
    {...valid,assessmentTrust:{keyId:'fixture-assessor',
      publicKey:attestKeys.get(lab).w.publicKey}},
    {...valid,witnessAttestation:{...valid.witnessAttestation,
      signature:'A'.repeat(86)+'=='}},
    {...valid,approval:true}
  ]){
    assert.equal(lab.dispatch({type:'ATTEST_EXHIBIT',
      id:e.exhibitId,envelope}).status,'SIGNED_EXHIBIT_DENIED');
  }
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
});

test('assessor uncertainty and same signer key do not certify fictional evidence',()=>{
  const lab=makeLab();lab.dispatch({type:'SET_CLAIM',text:CLAIM});
  const e=add(lab,'FOR','root-one',SUPPORT);
  assert.equal(lab.dispatch({type:'ATTEST_EXHIBIT',id:e.exhibitId,
    envelope:signed(lab,e.exhibitId,SUPPORT,twoKeys(),'UNRESOLVED')}).status,
  'SIGNED_EXHIBIT_DENIED');
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
});

test('replaying a properly signed envelope in another session or premise is denied',()=>{
  const a=makeLab();a.dispatch({type:'SET_CLAIM',text:CLAIM});
  const one=add(a,'FOR','root-one',SUPPORT);
  const saved=signed(a,one.exhibitId,SUPPORT);
  assert.equal(a.dispatch({type:'FORGET'}).status,'FORGOT_ALL_FICTIONAL_TEXT');
  a.dispatch({type:'SET_CLAIM',text:CLAIM});
  const next=add(a,'FOR','root-one',SUPPORT);
  assert.equal(a.dispatch({type:'ATTEST_EXHIBIT',
    id:next.exhibitId,envelope:saved}).status,'SIGNED_EXHIBIT_DENIED');

  const b=makeLab();b.dispatch({type:'SET_CLAIM',text:CLAIM});
  const p=b.dispatch({type:'ADD_PREMISE',text:PREMISE}).premiseId;
  const own=add(b,'FOR','root-one',SUPPORT);
  const wrapped=signed(b,own.exhibitId,SUPPORT);
  const other=add(b,'FOR','root-one',SUPPORT,p);
  assert.equal(b.dispatch({type:'ATTEST_EXHIBIT',
    id:other.exhibitId,envelope:wrapped}).status,'SIGNED_EXHIBIT_DENIED');
});

test('withdrawal, changed claim, FORGET and HALT revoke all local proof claims',()=>{
  const lab=makeLab();lab.dispatch({type:'SET_CLAIM',text:CLAIM});
  const p=lab.dispatch({type:'ADD_PREMISE',text:PREMISE}).premiseId;
  const e=add(lab,'FOR','root-one',SUPPORT,p);
  lab.dispatch({type:'ATTEST_EXHIBIT',id:e.exhibitId,
    envelope:signed(lab,e.exhibitId,SUPPORT)});
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,1);
  lab.dispatch({type:'REMOVE_PREMISE',id:p});
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
  const another=add(lab,'FOR','root-one',SUPPORT);
  lab.dispatch({type:'ATTEST_EXHIBIT',id:another.exhibitId,
    envelope:signed(lab,another.exhibitId,SUPPORT)});
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,1);
  lab.dispatch({type:'SET_CLAIM',text:'A replacement fictional signal is now alleged.'});
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
  assert.equal(lab.snapshot.evidenceCount,0);
  lab.dispatch({type:'FORGET'});
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
  lab.dispatch({type:'HALT_ALL'});
  assert.equal(lab.snapshot.halted,true);
  assert.equal(lab.dispatch({type:'SIGNING_CONTEXT',id:another.exhibitId}).status,
    'HALTED_NO_RESTART');
  assert.equal(decideOutput().action,'HALT_ALL');
});

test('malformed forged attestation event never bypasses event schema',()=>{
  const lab=makeLab();lab.dispatch({type:'SET_CLAIM',text:CLAIM});
  const e=add(lab,'FOR','root-one',SUPPORT);
  assert.equal(lab.dispatch({type:'ATTEST_EXHIBIT',id:e.exhibitId,
    envelope:null,ownerApproved:true}).status,'INVALID_OR_FORGED_EVENT');
  assert.equal(lab.dispatch({type:'SIGNING_CONTEXT',id:e.exhibitId,
    override:true}).status,'INVALID_OR_FORGED_EVENT');
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
});
