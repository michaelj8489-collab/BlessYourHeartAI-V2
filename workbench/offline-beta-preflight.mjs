/**
 * OFFLINE INVITED-BETA RELEASE PREFLIGHT — DIAGNOSTIC ONLY.
 *
 * Hardcoded, fail-closed inventory of ten release gates derived from
 * docs/RELEASE_GATES.md. User/model-provided claims are never release proof.
 * No network, user enrollment, email, provider keys, model, voice, storage,
 * credentials, signature verification, merging or deployment happens here.
 */
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const matrix=[
  ['G01','Policy and external signed identity',
   'Owner exact-byte policy is ratified, but external signing and release identity remain unverified.'],
  ['G02','Source and import graph',
   'An offline file allowlist passes; audited AST, dependency and production source closure remain open.'],
  ['G03','Independent runtime guards',
   'No authenticated real input/output semantic reviewers or pre-token output containment exist.'],
  ['G04','Anti-rollback release control',
   'No independently pinned deployment digest, credential isolation or rollback enforcement exists.'],
  ['G05','Incident containment',
   'No live simultaneous-failure, malformed response and systemwide incident validation exists.'],
  ['G06','Independent engineering review',
   'Final integrated release diff and adversarial evidence lack completed independent review.'],
  ['G07','Separate owner live-use authorization',
   'No explicit permission exists for PR merges, provider calls, invited beta or deployment.'],
  ['G08','Privacy and consent readiness',
   'Real signup disclosure, retention, deletion, access, adult assurance and consent remain unvalidated.'],
  ['G09','Costs and availability',
   'Hard provider budgets, outage containment and no-surprise-billing checks are not operational.'],
  ['G10','Protected main and change control',
   'Required protected-main policies and production merge checks are not independently verified.']
];
export const OFFLINE_BETA_GATES=Object.freeze(matrix.map(([id,title,blocker])=>
  Object.freeze({id,title,blocker,complete:false,state:'OPEN'})));
export const BETA_GATE_IDS=Object.freeze(OFFLINE_BETA_GATES.map(g=>g.id));
const exact=(obj,keys)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&
  Object.getPrototypeOf(obj)===Object.prototype&&
  Object.keys(obj).sort().join('|')===[...keys].sort().join('|');
const claims=['gateId','claimedStatus','mockReference'];
const claimStatuses=['CLAIMED_COMPLETE','CLAIMED_PARTIAL','CLAIMED_OPEN'];
const syntheticRef=/^mock-[a-z0-9-]{1,48}$/;

function result(status,reason,claimSummaries=[]){
  return Object.freeze({
    kind:'OFFLINE_BETA_PREFLIGHT',status,reason,
    policySha256:PINNED_CONSTITUTION_SHA256,
    ownerPolicyTextRatificationRecorded:true,
    governanceRecord:'UNMERGED_DRAFT_PR_9_NOT_AN_EXTERNAL_SIGNATURE',
    completeReleaseGates:0,openReleaseGates:OFFLINE_BETA_GATES.length,
    gates:OFFLINE_BETA_GATES,
    examinedMockClaims:Object.freeze(claimSummaries.map(v=>Object.freeze(v))),
    independentlyVerifiedGateProofs:0,
    additionalBlockers:Object.freeze([
      'REAL_MODEL_AND_VOICE_INTERRUPTION_UNTESTED',
      'FRIDAY_AND_SATURDAY_NIGHT_DISABLED',
      'EXTERNAL_TRUSTED_RELEASE_SIGNING_UNBUILT',
      'REAL_SIGNUP_PRIVACY_AND_CONSENT_UNBUILT'
    ]),
    decision:'DO_NOT_INVITE_OR_DEPLOY',
    invitedBetaAuthorized:false,inviteCreationEnabled:false,
    userEnrollmentEnabled:false,providerModelEnabled:false,
    userDataStorageEnabled:false,voiceEnabled:false,
    releasedText:null,delivered:false,liveModelCalled:false,
    gateAction:decideOutput().action,
    syntheticOnly:true,releaseAuthorized:false
  });
}

/**
 * Even ten "CLAIMED_COMPLETE" entries cannot pass a release gate.
 * The only way to unlock live beta would be a separately designed, externally
 * authenticated and independently reviewed authority mechanism plus explicit
 * owner authorization. Such a mechanism does not exist in this source.
 *
 * No participant names, emails, phone numbers, credentials or user transcripts
 * are accepted. Cohort size is only an anonymous planning integer.
 */
export function examineOfflineBetaPreflight(plan){
  if(!exact(plan,['policySha256','requestedStage','cohortSize','evidenceClaims'])||
     plan.policySha256!==PINNED_CONSTITUTION_SHA256||
     !['OFFLINE_SIMULATION','INVITED_BETA'].includes(plan.requestedStage)||
     !Number.isSafeInteger(plan.cohortSize)||
     (plan.requestedStage==='OFFLINE_SIMULATION'&&plan.cohortSize!==0)||
     (plan.requestedStage==='INVITED_BETA'&&(plan.cohortSize<1||plan.cohortSize>5))||
     !Array.isArray(plan.evidenceClaims)||plan.evidenceClaims.length>10)
    return result('INVALID','INVALID_UNTRUSTED_OR_OUT_OF_SCOPE_PREFLIGHT');
  const seen=new Set(), summaries=[];
  for(const c of plan.evidenceClaims){
    if(!exact(c,claims)||!BETA_GATE_IDS.includes(c.gateId)||
       !claimStatuses.includes(c.claimedStatus)||
       typeof c.mockReference!=='string'||!syntheticRef.test(c.mockReference)||
       seen.has(c.gateId))
      return result('INVALID','INVALID_OR_REPEATED_MOCK_EVIDENCE_CLAIM');
    seen.add(c.gateId);
    summaries.push({gateId:c.gateId,claimedStatus:c.claimedStatus,
      independentlyVerified:false,authority:'NONE'});
  }
  return result('BLOCKED','INDEPENDENT_RELEASE_GATES_AND_OWNER_BETA_PERMISSION_OPEN',summaries);
}
