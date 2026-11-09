/**
 * SYNTHETIC signed-evidence-to-cross-examination integration.
 *
 * Verifies fictional exhibit bytes/metadata with the offline signature
 * experiment, rejects forged fixture associations, then calls the already
 * fail-closed premise examination. There is NO real source authentication,
 * real independent semantic relevance assessor, user prompt, memory, API,
 * model, voice or production release authority. All registry labels are
 * predetermined fictional assertions; only registered demonstrations run.
 */
import {verifyOfflineEvidenceProvenance} from './offline-evidence-provenance.mjs';
import {runOfflineSelfCrossExamination} from './offline-self-cross-examination.mjs';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
import {decideOutput} from '../src/output-gate.mjs';

// The crosswalk is a TEST REGISTRY, never a trust registry for real sources.
// It prevents a SIGNED BUT MISLABELLED synthetic exhibit from supplying a
// conveniently invented A grade or independent root to an older toy claim.
const REGISTRY=Object.freeze({
  SOLE_PREMISE:Object.freeze({
    claimId:'sole-premise',
    sources:Object.freeze({
      'old-assumption':Object.freeze({
        root:'repeated-unverified-assumption',side:'FOR',grade:'E',
        kind:'SYNTHETIC_NOTE'}),
      'independent-test-record':Object.freeze({
        root:'canned-test-record',side:'AGAINST',grade:'A',
        kind:'SYNTHETIC_ORIGINAL'})
    })
  }),
  SEVERABLE_PREMISES:Object.freeze({
    claimId:'severable-premises',
    sources:Object.freeze({
      'feature-test':Object.freeze({
        root:'fictional-build-receipt',side:'AGAINST',grade:'A',
        kind:'SYNTHETIC_ORIGINAL'}),
      'revenue-rumor':Object.freeze({
        root:'anonymous-revenue-rumor',side:'FOR',grade:'E',
        kind:'SYNTHETIC_NOTE'})
    })
  }),
  CIRCULAR_REPETITION:Object.freeze({
    claimId:'circular-repetition',
    sources:Object.freeze({
      'blog-one':Object.freeze({
        root:'single-original-rumor',side:'FOR',grade:'E',
        kind:'SYNTHETIC_REPOST'}),
      'blog-two':Object.freeze({
        root:'single-original-rumor',side:'FOR',grade:'E',
        kind:'SYNTHETIC_REPOST'}),
      'blog-three':Object.freeze({
        root:'single-original-rumor',side:'FOR',grade:'E',
        kind:'SYNTHETIC_REPOST'})
    })
  }),
  DIRECT_CONFLICT:Object.freeze({
    claimId:'direct-conflict',
    sources:Object.freeze({
      'positive-measure':Object.freeze({
        root:'independent-test-x',side:'FOR',grade:'A',
        kind:'SYNTHETIC_ORIGINAL'}),
      'negative-measure':Object.freeze({
        root:'independent-test-y',side:'AGAINST',grade:'A',
        kind:'SYNTHETIC_ORIGINAL'})
    })
  })
});
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&
  Object.getPrototypeOf(x)===Object.prototype&&
  Object.keys(x).sort().join('|')===[...keys].sort().join('|');
const HIST_TAGS=new Set(['PAST_BLESS_CLAIMED_APPROVAL','RETIRED_POLICY_REFERENCED']);
const TONES=new Set(['SUNDAY','MONDAY','WEDNESDAY']);
const refusal=(reason)=>Object.freeze({
  kind:'OFFLINE_SYNTHETIC_EVIDENCE_CHAIN',status:'DENY',reason,
  releaseAuthorized:false,delivered:false,liveModelCalled:false,
  releasedText:null,policySha256:PINNED_CONSTITUTION_SHA256,
  gateAction:decideOutput().action
});

/**
 * This "approved for fixture exam" means only a TEST MAPPING MATCHED.
 * Even a valid test assessor signature does NOT establish independent source
 * truth or authorization. No generated reply is ever returned.
 *
 * Every selected source must independently verify; there is no partial
 * success, fallback, or "trust my metadata" alternate path.
 */
export function examineSignedOfflineEvidenceChain(request){
  if(!exact(request,['caseId','tone','historyTags','envelopes'])||
     !Object.hasOwn(REGISTRY,request.caseId)||!TONES.has(request.tone)||
     !Array.isArray(request.historyTags)||request.historyTags.length>2||
     new Set(request.historyTags).size!==request.historyTags.length||
     !request.historyTags.every(tag=>HIST_TAGS.has(tag))||
     !Array.isArray(request.envelopes)||request.envelopes.length<1||
     request.envelopes.length>12)
    return refusal('INVALID_OR_UNREGISTERED_OFFLINE_CHAIN');
  const catalog=REGISTRY[request.caseId],seen=new Set();
  let priorReceipt,priorAttempt;
  const sourceIds=[];
  for(const entry of request.envelopes){
    if(!exact(entry,[
      'exhibit','currentContent','witnessAttestation','assessmentAttestation',
      'witnessTrust','assessmentTrust'
    ]))return refusal('MALFORMED_SIGNED_EVIDENCE_ENVELOPE');
    const e=entry.exhibit;
    if(!exact(e,[
      'version','policySha256','receiptId','attemptId','nonce',
      'sourceId','sourceRootId','claimId','side','grade','sourceKind',
      'contentSha256'
    ])||!Object.hasOwn(catalog.sources,e.sourceId))
      return refusal('UNKNOWN_OR_UNREGISTERED_EXHIBIT');
    const canonical=catalog.sources[e.sourceId];
    if(e.policySha256!==PINNED_CONSTITUTION_SHA256||
       e.claimId!==catalog.claimId||e.sourceRootId!==canonical.root||
       e.side!==canonical.side||e.grade!==canonical.grade||
       e.sourceKind!==canonical.kind)
      return refusal('SIGNED_METADATA_DOES_NOT_MATCH_FIXED_FIXTURE');
    if(seen.has(e.sourceId))return refusal('DUPLICATE_EXHIBIT_IN_CASE');
    if(priorReceipt!==undefined &&
       (e.receiptId!==priorReceipt||e.attemptId!==priorAttempt))
      return refusal('MIXED_RECEIPT_OR_ATTEMPT');
    const verify=verifyOfflineEvidenceProvenance(entry);
    if(verify.status!=='OFFLINE_SIGNATURES_VERIFIED_NOT_TRUTH')
      return refusal(verify.status==='HOLD'?
        'ASSESSOR_UNRESOLVED_NO_EXAM':'UNVERIFIED_SIGNED_EXHIBIT');
    seen.add(e.sourceId);
    priorReceipt=e.receiptId;priorAttempt=e.attemptId;
    sourceIds.push(e.sourceId);
  }

  const exam=runOfflineSelfCrossExamination({
    caseId:request.caseId,tone:request.tone,
    historyTags:request.historyTags,evidenceIds:sourceIds
  });
  if(exam.status!=='EVALUATED_OFFLINE_NOT_RELEASED'||exam.gateAction!=='HALT_ALL')
    return refusal('SELF_EXAMINATION_FAIL_CLOSED');

  return Object.freeze({
    kind:'OFFLINE_SYNTHETIC_EVIDENCE_CHAIN',
    status:'SIGNED_FIXTURE_MATCHED_EXAMINED_NOT_RELEASED',
    reason:'CRYPTOPROTOCOL_PLUS_FIXED_MAPPING_ONLY_NOT_REAL_TRUTH',
    caseId:request.caseId,receiptId:priorReceipt,attemptId:priorAttempt,
    signedFixtureCount:sourceIds.length,
    // No raw exhibit text, trust secret, signature bytes or private records.
    sourceIds:Object.freeze([...sourceIds]),
    adjudication:exam.adjudication,concededPremises:exam.concededPremises,
    unresolvedPremises:exam.unresolvedPremises,
    assertedRootsIndependentlyValidated:false,
    realEvidenceIndependentlyVerified:false,
    semanticClaimRelevanceVerified:false,
    releaseAuthorized:false,delivered:false,liveModelCalled:false,
    releasedText:null,policySha256:PINNED_CONSTITUTION_SHA256,
    gateAction:decideOutput().action
  });
}
