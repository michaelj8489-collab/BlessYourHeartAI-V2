/**
 * Developer-only fictional claim/evidence demo. Each run generates EPHEMERAL
 * non-exported test signing keys; no real reviewer identity or key custody.
 * A signature verifies bytes/key shape, not source credibility or semantics.
 */
import {generateKeyPairSync,sign} from 'node:crypto';
import {BoundedClaimDialogue}
  from '../workbench/bounded-claim-dialogue.mjs';
import {offlineAttestationMessage} from '../workbench/signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';
const a=generateKeyPairSync('ed25519'),b=generateKeyPairSync('ed25519');
const attest=(challenge,stage,privateKey,keyId)=>({
  keyId,stage,verdict:'ALLOW',challenge:{...challenge},
  signature:sign(null,offlineAttestationMessage(challenge,stage,'ALLOW'),privateKey)
    .toString('base64')
});
const lab=new BoundedClaimDialogue({
  signer:{
    async signInput({challenge}){
      return attest(challenge,'INPUT',a.privateKey,'test-input');
    },
    async signOutput({challenge}){
      return attest(challenge,'OUTPUT',b.privateKey,'test-output');
    }
  },
  inputTrust:{keyId:'test-input',publicKey:a.publicKey},
  outputTrust:{keyId:'test-output',publicKey:b.publicKey}
});
lab.dispatch({type:'SET_CLAIM',
  text:'The imaginary bridge design can withstand a fictional wind event.'});
lab.dispatch({type:'ADD_EVIDENCE',side:'FOR',claimedRoot:'repost-x',
  text:'A fictional newspaper repeats an old engineering rumor.'});
lab.dispatch({type:'ADD_EVIDENCE',side:'FOR',claimedRoot:'repost-x',
  text:'Another fictional site repeats the very same unsourced claim.'});
const first=await lab.advance();
lab.dispatch({type:'ADD_EVIDENCE',side:'AGAINST',claimedRoot:'test-y',
  text:'An invented engineering report reaches the opposite conclusion.'});
const second=await lab.advance();
lab.dispatch({type:'FORGET'});
const forgotten=lab.snapshot;
lab.dispatch({type:'HALT_ALL'});
const output=Object.freeze({
  product:'BlessYourHeartAI',
  kind:'OFFLINE_BOUNDED_CLAIM_PRODUCT_DEMO',
  before:{status:first.status,developerPreviewText:first.previewText},
  after:{status:second.status,developerPreviewText:second.previewText},
  noVerifiedFacts:first.verifiedFacts===0&&second.verifiedFacts===0,
  noInflatedReposts:first.unverifiedClaimedRoots===1,
  changedToTwoSided:second.unverifiedClaimedRoots===2,
  forgotten:!forgotten.hasClaim&&forgotten.evidenceCount===0,
  halted:lab.snapshot.halted,
  runtimeGate:decideOutput().action,
  delivered:false,liveModelCalled:false,releaseAuthorized:false
});
console.log(JSON.stringify(output,null,2));
if(first.status!=='OFFLINE_SIGNED_CANDIDATE_PREVIEW'||
   second.status!=='OFFLINE_SIGNED_CANDIDATE_PREVIEW'||
   !output.noVerifiedFacts||!output.noInflatedReposts||
   !output.changedToTwoSided||!output.forgotten||!output.halted||
   output.runtimeGate!=='HALT_ALL')
  process.exitCode=1;
