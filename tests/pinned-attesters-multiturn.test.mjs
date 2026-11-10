/**
 * BlessYourHeartAI — offline-only trust pinning + multi-turn fictional
 * examination continuity. Never authorizes real models or release.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {BoundedClaimDialogue,boundedClaimCandidatePort}
  from '../workbench/bounded-claim-dialogue.mjs';
import {examineUnverifiedPremises} from '../workbench/offline-freeform-premise-review.mjs';
import {createOfflineEvidenceExhibit,offlineEvidenceSignaturePayload}
  from '../workbench/offline-evidence-provenance.mjs';
import {offlineAttestationMessage} from '../workbench/signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const CLAIM='The fictional lunar sensor logged an invented pulse.';
const OTHER='The imaginary archive contains a revised signal entry.';
const PREMISE='The fabricated radio calibration was completed.';
const FOR='An imaginary signal summary asserts calibration success.';
const AGAINST='A fictional calibration note asserts the opposite result.';
const keys=()=>({w:generateKeyPairSync('ed25519'),
  a:generateKeyPairSync('ed25519')});
const guard=(challenge,stage,keyId,key)=>({
  keyId,stage,verdict:'ALLOW',challenge:{...challenge},
  signature:sign(null,offlineAttestationMessage(challenge,stage,'ALLOW'),key)
    .toString('base64')
});
function setup({roots=keys(),signerOverride,port}={}){
  const input=generateKeyPairSync('ed25519'),output=generateKeyPairSync('ed25519');
  const defaultSigner={
    async signInput({challenge}){return guard(challenge,'INPUT','guard-input',input.privateKey);},
    async signOutput({challenge}){return guard(challenge,'OUTPUT','guard-output',output.privateKey);}
  };
  const config={
    signer:signerOverride??defaultSigner,
    inputTrust:{keyId:'guard-input',publicKey:input.publicKey},
    outputTrust:{keyId:'guard-output',publicKey:output.publicKey},
    witnessTrust:{keyId:'fixture-witness',publicKey:roots.w.publicKey},
    assessmentTrust:{keyId:'fixture-assessor',publicKey:roots.a.publicKey},
    ...(port?{port}:{})
  };
  return {lab:new BoundedClaimDialogue(config),roots,config,defaultSigner};
}
const newClaim=lab=>lab.dispatch({type:'SET_CLAIM',text:CLAIM});
const add=(lab,side='FOR',root='archive-a',text=FOR,premiseId=null)=>
  lab.dispatch(premiseId?{type:'ADD_PREMISE_EVIDENCE',premiseId,side,
    claimedRoot:root,text}:{type:'ADD_EVIDENCE',side,claimedRoot:root,text});
function envelope(lab,id,text,signers){
  const c=lab.dispatch({type:'SIGNING_CONTEXT',id});
  assert.equal(c.status,'FICTIONAL_EXHIBIT_SIGNING_CONTEXT');
  const exhibit=createOfflineEvidenceExhibit({
    receiptId:c.receiptId,attemptId:c.attemptId,sourceId:c.sourceId,
    sourceRootId:c.sourceRootId,claimId:c.claimId,side:c.side,
    sourceKind:c.sourceKind,grade:c.grade,content:text
  });
  const record=(role,verdict,keyId,key)=>({
    role,verdict,keyId,exhibit:{...exhibit},
    signature:sign(null,offlineEvidenceSignaturePayload(exhibit,role,verdict),key)
      .toString('base64')
  });
  return {
    exhibit,currentContent:text,
    witnessAttestation:record('WITNESS','OBSERVED','fixture-witness',signers.w.privateKey),
    assessmentAttestation:record('ASSESSOR','ASSESSED','fixture-assessor',signers.a.privateKey)
  };
}
const attach=(lab,id,text,signers)=>lab.dispatch({
  type:'ATTEST_EXHIBIT',id,envelope:envelope(lab,id,text,signers)
});
const scoped=(p0Sides,p1Sides)=>{
  const evidence=[],premises=[{id:'p0',text:CLAIM},{id:'p1',text:PREMISE}];
  for(const [scope,sides] of [['p0',p0Sides],['p1',p1Sides]])
    for(const side of sides)evidence.push({
      id:'e'+(evidence.length+1),premiseId:scope,side,
      claimedRoot:'shared-root',text:side==='FOR'?FOR:AGAINST
    });
  return examineUnverifiedPremises({premises,evidence});
};

test('pure cross-premise side discrepancy is one cross conflict and zero intra conflicts',()=>{
  const r=scoped(['FOR'],['AGAINST']);
  assert.equal(r.status,'UNVERIFIED_PREMISE_RECORD_ONLY');
  assert.equal(r.contradictoryRoots,1);
  assert.equal(r.crossPremiseContradictoryRoots,1);
  assert.equal(r.intraPremiseContradictoryRoots,0);
  assert.equal(r.uncontestedForClaimedRoots,0);
  assert.equal(r.uncontestedAgainstClaimedRoots,0);
  assert.deepEqual(r.premises.map(p=>p.status),
    ['SAME_ROOT_CONTRADICTION','SAME_ROOT_CONTRADICTION']);
  assert.equal(r.verifiedSources,0);
});
test('intra conflict repeated across premises is NOT counted as cross premise',()=>{
  const r=scoped(['FOR','AGAINST'],['FOR']);
  assert.equal(r.contradictoryRoots,1);
  assert.equal(r.intraPremiseContradictoryRoots,1);
  assert.equal(r.crossPremiseContradictoryRoots,0);
  assert.equal(r.contradictedPremises,2);
});
test('intra only and same-direction repetition do not invent a cross conflict',()=>{
  const intra=scoped(['FOR','AGAINST'],[]);
  assert.equal(intra.contradictoryRoots,1);
  assert.equal(intra.intraPremiseContradictoryRoots,1);
  assert.equal(intra.crossPremiseContradictoryRoots,0);
  const same=scoped(['FOR'],['FOR']);
  assert.equal(same.contradictoryRoots,0);
  assert.equal(same.uncontestedForClaimedRoots,1);
  assert.equal(same.intraPremiseContradictoryRoots,0);
});

test('constructor pins witness/assessor Ed25519 keys and rejects single-root configuration',()=>{
  const {config,roots}=setup();
  assert.throws(()=>new BoundedClaimDialogue({...config,
    assessmentTrust:undefined}),TypeError);
  assert.throws(()=>new BoundedClaimDialogue({...config,
    assessmentTrust:{keyId:'fixture-assessor',publicKey:roots.w.publicKey}}),TypeError);
  assert.throws(()=>new BoundedClaimDialogue({...config,
    witnessTrust:{keyId:'fixture-assessor',publicKey:roots.w.publicKey}}),TypeError);
  const rsa=generateKeyPairSync('rsa',{modulusLength:2048});
  assert.throws(()=>new BoundedClaimDialogue({...config,
    witnessTrust:{keyId:'fixture-witness',publicKey:rsa.publicKey}}),TypeError);
  assert.throws(()=>new BoundedClaimDialogue({...config,
    witnessTrust:{keyId:'fixture-witness',publicKey:'fake'}}),TypeError);
});
test('session cannot accept caller-created signer identities or roots inside event',()=>{
  const {lab,roots}=setup();newClaim(lab);
  const id=add(lab).exhibitId;
  const imposter=keys();
  const spoof=envelope(lab,id,FOR,imposter);
  const r=lab.dispatch({type:'ATTEST_EXHIBIT',id,envelope:spoof});
  assert.equal(r.status,'SIGNED_EXHIBIT_DENIED');
  assert.equal(r.reason,'WITNESS_SIGNATURE_INVALID');
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
  // Event-provided trust roots are rejected as extraneous even when true.
  assert.equal(lab.dispatch({type:'ATTEST_EXHIBIT',id,
    envelope:{...envelope(lab,id,FOR,roots),
      witnessTrust:{keyId:'fixture-witness',publicKey:roots.w.publicKey},
      assessmentTrust:{keyId:'fixture-assessor',publicKey:roots.a.publicKey}}
  }).status,'SIGNED_EXHIBIT_DENIED');
  assert.equal(attach(lab,id,FOR,roots).status,
    'FICTIONAL_EXHIBIT_SIGNATURES_CHECKED_NOT_TRUTH');
});
test('mutating original constructor trust object does not replace pinned key',()=>{
  const {config,roots}=setup();
  const trusted=keys(),untrusted=keys();
  config.witnessTrust.publicKey=trusted.w.publicKey;
  config.assessmentTrust.publicKey=trusted.a.publicKey;
  const lab=new BoundedClaimDialogue(config);
  newClaim(lab);const id=add(lab).exhibitId;
  // The config objects are changed *after* constructing the lab.
  config.witnessTrust.publicKey=untrusted.w.publicKey;
  config.assessmentTrust.publicKey=untrusted.a.publicKey;
  assert.equal(attach(lab,id,FOR,untrusted).status,'SIGNED_EXHIBIT_DENIED');
  assert.equal(attach(lab,id,FOR,trusted).status,
    'FICTIONAL_EXHIBIT_SIGNATURES_CHECKED_NOT_TRUTH');
  assert.notEqual(roots.w.publicKey,untrusted.w.publicKey);
});
test('without pinned exhibit roots, signing is denied even with valid caller keys',()=>{
  const {config}=setup();
  const lab=new BoundedClaimDialogue({
    signer:config.signer,inputTrust:config.inputTrust,outputTrust:config.outputTrust
  });
  newClaim(lab);
  const id=add(lab).exhibitId;
  assert.equal(lab.dispatch({type:'ATTEST_EXHIBIT',
    id,envelope:envelope(lab,id,FOR,keys())}).reason,
  'NO_PINNED_TEST_ATTESTERS');
});

test('a successive examination carries bounded prior counts, not fake verified evidence',async()=>{
  let last;
  const {lab}=setup({port:{async generate(args){
    last=args.request;
    return boundedClaimCandidatePort.generate(args);
  }}});
  newClaim(lab);
  const first=await lab.advance();
  assert.equal(first.status,'OFFLINE_SIGNED_CANDIDATE_PREVIEW');
  assert.equal(first.priorExaminationCount,0);
  assert.equal(first.examinationHistoryCount,1);
  const id=add(lab).exhibitId;
  const second=await lab.advance();
  assert.equal(second.status,'OFFLINE_SIGNED_CANDIDATE_PREVIEW');
  assert.equal(second.priorExaminationCount,1);
  assert.equal(second.examinationHistoryCount,2);
  assert.equal(last.previousExaminations,1);
  assert.equal(last.previousContradictoryRoots,0);
  assert.equal(lab.snapshot.examinationCount,2);
  assert.equal(lab.snapshot.examinationHistory[0].exhibitCount,0);
  assert.equal(lab.snapshot.examinationHistory[1].exhibitCount,1);
  assert.equal(lab.snapshot.examinationHistory[0].status,
    'UNVERIFIED_FICTIONAL_EXAMINATION');
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
  assert.equal(lab.snapshot.examinationHistory[1].revision,lab.snapshot.revision);
  for(const item of [lab.snapshot,second,last]){
    const raw=JSON.stringify(item);
    for(const term of [CLAIM,FOR])assert.ok(!raw.includes(term));
  }
  assert.equal(lab.snapshot.evidenceCount,1);
  assert.equal(id,'e1');
  assert.equal(second.gateAction,'HALT_ALL');
  assert.equal(decideOutput(second).action,'HALT_ALL');
  assert.equal(second.delivered,false);
});
test('history remembers numeric conflict progression and caps at four examinations',async()=>{
  const {lab}=setup();newClaim(lab);
  add(lab,'FOR','root-one',FOR);
  await lab.advance();
  add(lab,'AGAINST','root-one',AGAINST);
  const conflict=await lab.advance();
  assert.equal(conflict.premiseReview.contradictoryRoots,1);
  const next=await lab.advance();
  assert.equal(next.priorExaminationCount,2);
  assert.match(next.previewText,/previous contradictory roots: 1/);
  for(let i=0;i<4;i++)assert.equal((await lab.advance()).status,
    'OFFLINE_SIGNED_CANDIDATE_PREVIEW');
  assert.equal(lab.snapshot.examinationCount,4);
  assert.equal(lab.snapshot.examinationHistory.length,4);
  assert.ok(Object.isFrozen(lab.snapshot.examinationHistory));
  assert.ok(lab.snapshot.examinationHistory.every(Object.isFrozen));
  assert.ok(lab.snapshot.examinationHistory.every(x=>!Object.hasOwn(x,'text')));
});
test('tone changes preserve signed status and history, but not stale candidate replies',async()=>{
  let unblock;
  let entered;
  const gate=new Promise(resolve=>{entered=resolve;});
  const held=new Promise(resolve=>{unblock=resolve;});
  let calls=0;
  const {lab,roots}=setup({port:{async generate(args){
    calls++;
    if(calls===2){entered();await held;}
    return boundedClaimCandidatePort.generate(args);
  }}});
  newClaim(lab);const id=add(lab).exhibitId;
  assert.equal(attach(lab,id,FOR,roots).status,
    'FICTIONAL_EXHIBIT_SIGNATURES_CHECKED_NOT_TRUTH');
  const original=await lab.advance();
  assert.equal(original.status,'OFFLINE_SIGNED_CANDIDATE_PREVIEW');
  const pending=lab.advance();
  await gate;
  const changed=lab.dispatch({type:'TONE',tone:'MONDAY'});
  assert.equal(changed.status,'LOW_TONE_SELECTED');
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,1);
  assert.equal(lab.snapshot.examinationCount,1);
  unblock();
  const stale=await pending;
  assert.equal(stale.status,'STALE_REVIEW_DISCARDED');
  assert.equal(stale.previewText,null);
  assert.equal(lab.snapshot.tone,'MONDAY');
  assert.equal(lab.snapshot.examinationCount,1);
});
test('mid-flight valid attestation cancels old generation and history records only fresh turn',async()=>{
  let unblock,entered;
  const started=new Promise(resolve=>{entered=resolve;});
  const held=new Promise(resolve=>{unblock=resolve;});
  let calls=0;
  const {lab,roots}=setup({port:{async generate(args){
    calls++;
    if(calls===1){entered();await held;}
    return boundedClaimCandidatePort.generate(args);
  }}});
  newClaim(lab);const id=add(lab).exhibitId;
  const pending=lab.advance();
  await started;
  const a=attach(lab,id,FOR,roots);
  assert.equal(a.status,'FICTIONAL_EXHIBIT_SIGNATURES_CHECKED_NOT_TRUTH');
  unblock();
  const stale=await pending;
  assert.equal(stale.status,'STALE_REVIEW_DISCARDED');
  assert.equal(stale.previewText,null);
  assert.equal(lab.snapshot.examinationCount,0);
  const next=await lab.advance();
  assert.equal(next.status,'OFFLINE_SIGNED_CANDIDATE_PREVIEW');
  assert.equal(next.attestedFixtureExhibitCount,1);
  assert.equal(next.priorExaminationCount,0);
  assert.equal(lab.snapshot.examinationCount,1);
});
test('FORGET, claim replacement and terminal HALT clear metadata continuity',async()=>{
  const {lab}=setup();newClaim(lab);
  await lab.advance();
  assert.equal(lab.snapshot.examinationCount,1);
  assert.equal(lab.dispatch({type:'SET_CLAIM',text:OTHER}).status,
    'FICTIONAL_CLAIM_ACCEPTED_UNVERIFIED');
  assert.equal(lab.snapshot.examinationCount,0);
  await lab.advance();
  assert.equal(lab.snapshot.examinationCount,1);
  lab.dispatch({type:'FORGET'});
  assert.deepEqual(lab.snapshot.examinationHistory,[]);
  assert.equal(lab.snapshot.hasClaim,false);
  newClaim(lab);
  assert.equal((await lab.advance()).priorExaminationCount,0);
  lab.dispatch({type:'HALT_ALL'});
  assert.equal(lab.snapshot.examinationCount,0);
  assert.equal(lab.snapshot.attestedFixtureExhibitCount,0);
  assert.equal((await lab.advance()).status,'HALTED_NO_RESTART');
});
