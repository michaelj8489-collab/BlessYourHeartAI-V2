/**
 * BlessYourHeartAI offline product demo: fictional freeform premise challenge.
 * Local ephemeral test keys only, no model, user content or runtime release.
 */
import {generateKeyPairSync,sign} from 'node:crypto';
import {BoundedClaimDialogue} from '../workbench/bounded-claim-dialogue.mjs';
import {offlineAttestationMessage} from '../workbench/signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const inputKey=generateKeyPairSync('ed25519');
const outputKey=generateKeyPairSync('ed25519');
const attest=(challenge,stage,keyId,privateKey)=>({
  keyId,stage,verdict:'ALLOW',challenge:{...challenge},
  signature:sign(null,offlineAttestationMessage(challenge,stage,'ALLOW'),privateKey)
    .toString('base64')
});
const lab=new BoundedClaimDialogue({
  signer:{
    async signInput({challenge}){
      return attest(challenge,'INPUT','fictional-input-key',inputKey.privateKey);
    },
    async signOutput({challenge}){
      return attest(challenge,'OUTPUT','fictional-output-key',outputKey.privateKey);
    }
  },
  inputTrust:{keyId:'fictional-input-key',publicKey:inputKey.publicKey},
  outputTrust:{keyId:'fictional-output-key',publicKey:outputKey.publicKey}
});
const claim=lab.dispatch({
  type:'SET_CLAIM',text:'An imaginary bridge can carry the invented load.'
});
const premise=lab.dispatch({
  type:'ADD_PREMISE',text:'The fictional inspection report is complete.'
});
lab.dispatch({
  type:'ADD_PREMISE_EVIDENCE',premiseId:premise.premiseId,side:'FOR',
  claimedRoot:'imaginary-inspector',
  text:'A fictional note says the inspection was completed.'
});
const first=await lab.advance();
lab.dispatch({
  type:'ADD_PREMISE_EVIDENCE',premiseId:premise.premiseId,side:'AGAINST',
  claimedRoot:'imaginary-inspector',
  text:'A fictional copy says the same inspection was NOT completed.'
});
const disputed=await lab.advance();
lab.dispatch({type:'FORGET'});
const forgot=lab.snapshot;
lab.dispatch({type:'HALT_ALL'});
const result=Object.freeze({
  product:'BlessYourHeartAI',
  kind:'OFFLINE_FREEFORM_PREMISE_CHALLENGE_DEMO',
  claimAccepted:claim.status==='FICTIONAL_CLAIM_ACCEPTED_UNVERIFIED',
  premiseAccepted:premise.status==='FICTIONAL_PREMISE_ADDED_UNVERIFIED',
  before:{status:first.status,premiseCount:first.premiseReview?.premiseCount,
    contradictionCount:first.premiseReview?.contradictoryRoots},
  after:{status:disputed.status,premiseCount:disputed.premiseReview?.premiseCount,
    contradictionCount:disputed.premiseReview?.contradictoryRoots,
    adjudication:disputed.premiseReview?.adjudication,
    developerPreviewText:disputed.previewText},
  abstains:disputed.premiseReview?.concededPremises.length===0,
  forgotten:forgot.premiseCount===0&&forgot.evidenceCount===0,
  halted:lab.snapshot.halted,
  runtimeGate:decideOutput().action,
  delivered:false,liveModelCalled:false,releaseAuthorized:false
});
console.log(JSON.stringify(result,null,2));
if(!result.claimAccepted||!result.premiseAccepted||
   first.status!=='OFFLINE_SIGNED_CANDIDATE_PREVIEW'||
   disputed.status!=='OFFLINE_SIGNED_CANDIDATE_PREVIEW'||
   result.before.contradictionCount!==0||result.after.contradictionCount!==1||
   result.after.adjudication!=='ABSTAIN_UNVERIFIED_FREEFORM_EVIDENCE'||
   !result.abstains||!result.forgotten||!result.halted||
   result.runtimeGate!=='HALT_ALL')process.exitCode=1;
