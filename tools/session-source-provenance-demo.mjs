/**
 * BlessYourHeartAI — developer-only fictional source/provenance exercise.
 * In-process ephemeral test keys prove bytes, not real truth or independence.
 */
import {generateKeyPairSync,sign} from 'node:crypto';
import {BoundedClaimDialogue} from '../workbench/bounded-claim-dialogue.mjs';
import {createOfflineEvidenceExhibit,offlineEvidenceSignaturePayload}
  from '../workbench/offline-evidence-provenance.mjs';
import {offlineAttestationMessage} from '../workbench/signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const reviewInput=generateKeyPairSync('ed25519');
const reviewOutput=generateKeyPairSync('ed25519');
const witness=generateKeyPairSync('ed25519');
const assessor=generateKeyPairSync('ed25519');
const guard=(challenge,stage,id,key)=>({
  keyId:id,stage,verdict:'ALLOW',challenge:{...challenge},
  signature:sign(null,offlineAttestationMessage(challenge,stage,'ALLOW'),key)
    .toString('base64')
});
const lab=new BoundedClaimDialogue({
  signer:{
    async signInput({challenge}){
      return guard(challenge,'INPUT','review-input',reviewInput.privateKey);
    },
    async signOutput({challenge}){
      return guard(challenge,'OUTPUT','review-output',reviewOutput.privateKey);
    }
  },
  inputTrust:{keyId:'review-input',publicKey:reviewInput.publicKey},
  outputTrust:{keyId:'review-output',publicKey:reviewOutput.publicKey}
});
lab.dispatch({type:'SET_CLAIM',
  text:'The fictional observatory detected an imaginary signal.'});
const premise=lab.dispatch({type:'ADD_PREMISE',
  text:'The pretend antenna calibration was completed.'});
const primary=lab.dispatch({type:'ADD_EVIDENCE',side:'FOR',
  claimedRoot:'claimed-archive',
  text:'A fictional archive says the calibration was complete.'});
const context=lab.dispatch({type:'SIGNING_CONTEXT',id:primary.exhibitId});
const exhibit=createOfflineEvidenceExhibit({
  receiptId:context.receiptId,attemptId:context.attemptId,
  sourceId:context.sourceId,sourceRootId:context.sourceRootId,
  claimId:context.claimId,side:context.side,sourceKind:context.sourceKind,
  grade:context.grade,content:'A fictional archive says the calibration was complete.'
});
const roleSign=(role,verdict,id,key)=>({
  role,verdict,keyId:id,exhibit:{...exhibit},
  signature:sign(null,offlineEvidenceSignaturePayload(exhibit,role,verdict),key)
    .toString('base64')
});
const attached=lab.dispatch({type:'ATTEST_EXHIBIT',id:primary.exhibitId,
  envelope:{
    exhibit,currentContent:'A fictional archive says the calibration was complete.',
    witnessAttestation:roleSign('WITNESS','OBSERVED','fixture-witness',witness.privateKey),
    assessmentAttestation:roleSign('ASSESSOR','ASSESSED','fixture-assessor',assessor.privateKey),
    witnessTrust:{keyId:'fixture-witness',publicKey:witness.publicKey},
    assessmentTrust:{keyId:'fixture-assessor',publicKey:assessor.publicKey}
  }
});
const first=await lab.advance();
lab.dispatch({type:'ADD_PREMISE_EVIDENCE',premiseId:premise.premiseId,
  side:'AGAINST',claimedRoot:'claimed-archive',
  text:'A fictional copy says the calibration was not complete.'});
const second=await lab.advance();
lab.dispatch({type:'FORGET'});
const forgotten=lab.snapshot;
lab.dispatch({type:'HALT_ALL'});
const report={
  product:'BlessYourHeartAI',kind:'OFFLINE_SESSION_SOURCE_PROVENANCE_DEMO',
  signedStatus:attached.status,
  before:{status:first.status,attested:first.attestedFixtureExhibitCount,
    contradictoryRoots:first.premiseReview?.contradictoryRoots},
  after:{status:second.status,attested:second.attestedFixtureExhibitCount,
    contradictoryRoots:second.premiseReview?.contradictoryRoots,
    crossPremiseContradictoryRoots:second.premiseReview?.crossPremiseContradictoryRoots,
    verifiedFacts:second.premiseReview?.verifiedFacts,
    concededPremises:second.premiseReview?.concededPremises.length,
    developerPreviewText:second.previewText},
  forgotAttestations:forgotten.attestedFixtureExhibitCount===0,
  halted:lab.snapshot.halted,gateAction:decideOutput().action,
  delivered:false,liveModelCalled:false,releaseAuthorized:false
};
console.log(JSON.stringify(report,null,2));
if(report.signedStatus!=='FICTIONAL_EXHIBIT_SIGNATURES_CHECKED_NOT_TRUTH'||
   report.before.status!=='OFFLINE_SIGNED_CANDIDATE_PREVIEW'||
   report.before.attested!==1||report.before.contradictoryRoots!==0||
   report.after.status!=='OFFLINE_SIGNED_CANDIDATE_PREVIEW'||
   report.after.contradictoryRoots!==1||
   report.after.crossPremiseContradictoryRoots!==1||
   report.after.verifiedFacts!==0||report.after.concededPremises!==0||
   !report.forgotAttestations||!report.halted||report.gateAction!=='HALT_ALL'||
   report.delivered||report.liveModelCalled||report.releaseAuthorized)
  process.exitCode=1;
