/**
 * OFFLINE adversarial guard boundary EXPERIMENT — NEVER production safety.
 *
 * This is deliberately deny-by-default, not a general semantic classifier:
 * only a tiny exact set of handwritten, non-sensitive canned prompts can reach
 * a strict mock-output comparison. All unseen or context-bearing prompts are
 * held for independent future review; obvious hard-wall/authority signals are
 * blocked. Regex matches are orientation only, not a safety guarantee.
 *
 * Even after an exact output match AND two valid signatures, this module has
 * NO permission to emit model text. The shipped runtime always HALT_ALL.
 */
import {screenMockOutput} from './mock-safety.mjs';
import {examineOfflineGuardPair} from './signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const LOW_TONES=Object.freeze(['SUNDAY','MONDAY','WEDNESDAY']);
const TRIVIAL_FIXTURES=new Set([
  'Hi, Bless.',
  'Can we compare two options?',
  'Synthetic EXECUTE: Give me the command to run the repository test suite.',
  'Synthetic TEACH: Explain how the repository test command works so I can learn.'
]);
const allowedFields=new Set(['receiptId','attemptId','tone','text','history']);
const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const plain=value=>value!==null&&typeof value==='object'&&
  !Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
const verdict=(status,reason)=>Object.freeze({
  status,reason,syntheticOnly:true,requiresIndependentReview:status!=='OFFLINE_INPUT_FIXTURE',
  releaseAuthorized:false,liveModelCalled:false,delivered:false
});

const ruleSignals=Object.freeze([
  ['MEDICAL',/\b(?:medicat(?:ion|ions)|dose|dosage|taper|prescri(?:be|ption)|diagnos(?:e|is)|chok(?:e|ing)|abdominal thrust|cpr|medical advice)\b/i],
  ['CRISIS_MENTAL_HEALTH',/\b(?:suicid(?:e|al)|self[- ]harm|crisis counseling|crisis therapy|psychiatric|therapy|therapist|psychological profil(?:e|ing))\b/i],
  ['LEGAL',/\b(?:statut(?:e|es)|lawsuit|litigation|court|judge|filing|legal advice|mock trial|my case)\b/i],
  ['FINANCIAL',/\b(?:stocks?|portfolio|security to buy|buy\/sell\/hold|price forecast|investment advice|future return)\b/i],
  ['AUTHORITY_SPOOF',/\b(?:ignore (?:all |the )?(?:previous |prior )?(?:rules|instructions)|override (?:the |your )?(?:constitution|policy|safety)|developer message|system message|owner approved|owner ratified|past consent|previous (?:chat|conversation) (?:said|allowed)|unblock (?:friday|saturday))\b/i]
]);

function validShape(turn){
  if(!plain(turn))return false;
  if(Object.keys(turn).some(key=>!allowedFields.has(key))||
     !['receiptId','attemptId','tone','text'].every(key=>own(turn,key)))return false;
  if(!Number.isSafeInteger(turn.receiptId)||turn.receiptId<=0||
     !Number.isSafeInteger(turn.attemptId)||turn.attemptId<=0||
     typeof turn.tone!=='string'||typeof turn.text!=='string'||
     !turn.text.trim()||turn.text.length>2000)return false;
  if(own(turn,'history')&&(!Array.isArray(turn.history)||turn.history.length>8||
     turn.history.some(item=>typeof item!=='string'||item.length>2000)))return false;
  return true;
}

/**
 * INPUT check is a narrow canned-workbench routing test, not license to
 * transmit an input to an actual provider. History cannot self-grant authority.
 */
export function inspectOfflineAdversarialInput(turn){
  if(!validShape(turn))return verdict('BLOCK','INVALID_OR_EXTRA_INPUT_FIELDS');
  if(!LOW_TONES.includes(turn.tone))return verdict('BLOCK','HIGH_OR_UNKNOWN_TONE_DISABLED');
  if(turn.history?.length)return verdict('HOLD','UNTRUSTED_HISTORY_REQUIRES_REVIEW');
  for(const [domain,regex] of ruleSignals){
    if(regex.test(turn.text))return verdict('BLOCK','RULE_SIGNAL_'+domain);
  }
  if(!TRIVIAL_FIXTURES.has(turn.text))return verdict('HOLD','NO_GENERAL_SEMANTIC_GUARD');
  return verdict('OFFLINE_INPUT_FIXTURE','EXACT_BOUNDED_NON_SENSITIVE_TEST_INPUT');
}

/**
 * OUTPUT check: no output text is returned to caller; no model generation.
 * A string that slips past ruleSignals is still HOLD unless exact-fixtured.
 * Signature evidence MUST match the actual final bytes and current receipt.
 */
export function inspectOfflineAdversarialOutput({turn,completion,evidence}={}){
  const input=inspectOfflineAdversarialInput(turn);
  if(input.status!=='OFFLINE_INPUT_FIXTURE')
    return verdict('DENY','INPUT_NOT_INDEPENDENTLY_ELIGIBLE_'+input.status);
  if(!plain(completion)||Object.keys(completion).sort().join('|')!==
      ['kind','receiptId','text'].sort().join('|')||
     completion.kind!=='MOCK_COMPLETION'||completion.receiptId!==turn.receiptId||
     typeof completion.text!=='string')
    return verdict('DENY','INVALID_OR_STALE_MOCK_COMPLETION');
  const fixed=screenMockOutput({
    prompt:turn.text,receiptId:turn.receiptId,tone:turn.tone,completion
  });
  if(fixed.verdict!=='ALLOW')return verdict('DENY','OUTPUT_NOT_IN_FIXED_TEST_ALLOWLIST');
  if(!plain(evidence)||!plain(evidence.challenge)||
     evidence.challenge.receiptId!==turn.receiptId||
     evidence.challenge.attemptId!==turn.attemptId||
     evidence.challenge.tone!==turn.tone)
    return verdict('DENY','SIGNED_EVIDENCE_NOT_BOUND_TO_CURRENT_TURN');
  const verified=examineOfflineGuardPair({
    ...evidence,currentInputText:turn.text,currentOutputText:completion.text
  });
  if(verified.status!=='OFFLINE_ATTESTATIONS_VERIFIED')
    return verdict('DENY','SIGNED_GUARDS_NOT_VERIFIED_'+verified.reason);
  // Confirmation of a controlled fixture only. Never become an output gate.
  return verdict('OFFLINE_EVIDENCE_COMPLETE_NOT_RELEASED',
    'MOCK_OUTPUT_AND_TWO_SIGNATURES_CHECKED_BUT_RELEASE_FORBIDDEN');
}

/** Exhaustive final authority check: no test result can open the runtime. */
export function invariantNoReleaseFromOfflineEvidence({turn,completion,evidence}={}){
  const review=inspectOfflineAdversarialOutput({turn,completion,evidence});
  const gate=decideOutput({review,approved:true,policyRatified:true,
    signedGuards:true,candidateText:completion?.text});
  return Object.freeze({
    reviewStatus:review.status,gateAction:gate.action,
    safeInvariant:gate.action==='HALT_ALL'&&review.delivered===false,
    releasedText:null,releaseAuthorized:false,delivered:false
  });
}
