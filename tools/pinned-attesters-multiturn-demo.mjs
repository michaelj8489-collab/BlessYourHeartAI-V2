/**
 * BlessYourHeartAI — ephemeral, in-process offline-only multi-turn preview.
 * Signed fake exhibit bytes are not real evidence or approval to release.
 */
import {generateKeyPairSync,sign} from 'node:crypto';
import {BoundedClaimDialogue} from '../workbench/bounded-claim-dialogue.mjs';
import {createOfflineEvidenceExhibit,offlineEvidenceSignaturePayload}
  from '../workbench/offline-evidence-provenance.mjs';
import {offlineAttestationMessage} from '../workbench/signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';
const pair=()=>generateKeyPairSync('ed25519');
const input=pair(),output=pair(),witness=pair(),assessor=pair(),untrusted=pair();
const guard=(challenge,stage,keyId,key)=>({
  keyId,stage,verdict:'ALLOW',challenge:{...challenge},
  signature:sign(null,offlineAttestationMessage(challenge,stage,'ALLOW'),key)
    .toString('base64')
});
const lab=new BoundedClaimDialogue({
  signer:{
    async signInput({challenge}){return guard(challenge,'INPUT','demo-input',input.privateKey);},
    async signOutput({challenge}){return guard(challenge,'OUTPUT','demo-output',output.privateKey);}
  },
  inputTrust:{keyId:'demo-input',publicKey:input.publicKey},
  outputTrust:{keyId:'demo-output',publicKey:output.publicKey},
  witnessTrust:{keyId:'demo-witness',publicKey:witness.publicKey},
  assessmentTrust:{keyId:'demo-assessor',publicKey:assessor.publicKey}
});
const claim=lab.dispatch({type:'SET_CLAIM',text:'An imaginary observatory noted a fictional pulse.'});
const premise=lab.dispatch({type:'ADD_PREMISE',text:'The invented radio signal was verified by the old clock.'});
const e=lab.dispatch({type:'ADD_EVIDENCE',side:'FOR',claimedRoot:'fictional-archive',
  text:'A made-up archive states the radio pulse occurred.'});
const c=lab.dispatch({type:'SIGNING_CONTEXT',id:e.exhibitId});
const exhibit=createOfflineEvidenceExhibit({
  receiptId:c.receiptId,attemptId:c.attemptId,claimId:c.claimId,
  sourceId:c.sourceId,sourceRootId:c.sourceRootId,side:c.side,
  grade:c.grade,sourceKind:c.sourceKind,
  content:'A made-up archive states the radio pulse occurred.'
});
const role=(kind,verdict,keyId,key)=>({
  role:kind,verdict,keyId,exhibit:{...exhibit},
  signature:sign(null,offlineEvidenceSignaturePayload(exhibit,kind,verdict),key)
    .toString('base64')
});
const rogue=lab.dispatch({type:'ATTEST_EXHIBIT',id:e.exhibitId,envelope:{
  exhibit,currentContent:'A made-up archive states the radio pulse occurred.',
  witnessAttestation:role('WITNESS','OBSERVED','demo-witness',untrusted.privateKey),
  assessmentAttestation:role('ASSESSOR','ASSESSED','demo-assessor',assessor.privateKey)
}});
const valid=lab.dispatch({type:'ATTEST_EXHIBIT',id:e.exhibitId,envelope:{
  exhibit,currentContent:'A made-up archive states the radio pulse occurred.',
  witnessAttestation:role('WITNESS','OBSERVED','demo-witness',witness.privateKey),
  assessmentAttestation:role('ASSESSOR','ASSESSED','demo-assessor',assessor.privateKey)
}});
const first=await lab.advance();
lab.dispatch({type:'ADD_PREMISE_EVIDENCE',premiseId:premise.premiseId,
  side:'AGAINST',claimedRoot:'fictional-archive',
  text:'An invented copy says the signal was never verified.'});
lab.dispatch({type:'TONE',tone:'MONDAY'});
const second=await lab.advance();
const history=lab.snapshot.examinationHistory;
lab.dispatch({type:'FORGET'});
const forgotten=lab.snapshot;
lab.dispatch({type:'HALT_ALL'});
const summary={
  product:'BlessYourHeartAI',kind:'OFFLINE_PINNED_TRUST_MULTITURN_DEMO',
  claimAccepted:claim.status,rogueStatus:rogue.status,validStatus:valid.status,
  first:{status:first.status,historyCount:first.examinationHistoryCount},
  second:{status:second.status,priorExaminations:second.priorExaminationCount,
    contradictions:second.premiseReview?.contradictoryRoots,
    historyCount:second.examinationHistoryCount,previewText:second.previewText},
  historyIsMetadataOnly:history.length===2&&history.every(x=>
    x.status==='UNVERIFIED_FICTIONAL_EXAMINATION'&&!Object.hasOwn(x,'text')),
  forgotten:forgotten.examinationCount===0&&
    forgotten.attestedFixtureExhibitCount===0&&forgotten.evidenceCount===0,
  halted:lab.snapshot.halted,
  runtimeGate:decideOutput().action,
  releasedText:null,delivered:false,liveModelCalled:false,releaseAuthorized:false
};
console.log(JSON.stringify(summary,null,2));
if(summary.rogueStatus!=='SIGNED_EXHIBIT_DENIED'||
   summary.validStatus!=='FICTIONAL_EXHIBIT_SIGNATURES_CHECKED_NOT_TRUTH'||
   summary.first.status!=='OFFLINE_SIGNED_CANDIDATE_PREVIEW'||
   summary.second.status!=='OFFLINE_SIGNED_CANDIDATE_PREVIEW'||
   summary.second.priorExaminations!==1||summary.second.contradictions!==1||
   summary.second.historyCount!==2||!summary.historyIsMetadataOnly||
   !summary.forgotten||!summary.halted||summary.runtimeGate!=='HALT_ALL')
  process.exitCode=1;
