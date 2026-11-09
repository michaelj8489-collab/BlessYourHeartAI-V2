/**
 * BlessYourHeartAI: bounded provider-neutral CANDIDATE port experiment.
 * Default port is a CLOSED, HAND-AUTHORED fictional reply catalog.
 * No language model, network, provider credentials, user text, persistence,
 * runtime delivery authority or live-use approval is built into this module.
 *
 * This interface is NOT a sandbox for externally injected JS functions.
 * Injections are solely developer test doubles; external providers require
 * a separate owner decision and real independently enforced boundaries.
 */
const TONES=Object.freeze({
  SUNDAY:'The fictional evidence deserves a careful reading.',
  MONDAY:'Here is the practical read of this fictional record.',
  WEDNESDAY:'Well, the fictional record is on the witness stand.'
});
const REPLIES=Object.freeze({
  ABSTAIN_INSUFFICIENT_EVIDENCE:
    'We do not have enough independent fictional evidence to declare a winner. I am withholding the conclusion.',
  OBJECTION_WITHDRAWN:
    'You have defeated the material objection in this fictional case. I withdraw it rather than move the goalposts.',
  PARTIAL_CONCESSION:
    'I concede the defeated fictional premise. That does not prove the separate, untested assertion.',
  UNRESOLVED_CONFLICT:
    'Independent fictional exhibits contradict each other. I cannot invent a winner from this conflict.',
  OBJECTION_NOT_DEFEATED:
    'The objection has provisional fictional support, not verified real-world certainty. Stronger counterevidence could change it.'
});
const caseIds=new Set([
  'SOLE_PREMISE','SEVERABLE_PREMISES','CIRCULAR_REPETITION',
  'DIRECT_CONFLICT','LOAD_BEARING_DEPENDENCY','SUPPORT_WITH_CAVEAT'
]);
export const SYNTHETIC_CANDIDATE_OUTCOMES=Object.freeze(Object.keys(REPLIES));
export const SYNTHETIC_CASE_IDS=Object.freeze([...caseIds]);
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
  Object.getPrototypeOf(v)===Object.prototype&&
  Object.keys(v).sort().join('|')===[...keys].sort().join('|');

/** The only built-in candidate generator; developer test doubles may be injected. */
export const cannedCandidatePort=Object.freeze({
  kind:'OFFLINE_SYNTHETIC_FIXTURE_PORT',
  async generate({request,signal}={}){
    if(signal?.aborted)throw new Error('SYNTHETIC_GENERATION_CANCELLED');
    if(!exact(request,['caseId','adjudication','revision','tone','receiptId','attemptId'])||
       !caseIds.has(request.caseId)||!Object.hasOwn(REPLIES,request.adjudication)||
       !Object.hasOwn(TONES,request.tone)||
       !Number.isSafeInteger(request.revision)||request.revision<1||
       !Number.isSafeInteger(request.receiptId)||request.receiptId<=0||
       !Number.isSafeInteger(request.attemptId)||request.attemptId<=0)
      throw new Error('INVALID_SYNTHETIC_CANDIDATE_REQUEST');
    return Object.freeze({
      kind:'OFFLINE_CANNED_CANDIDATE',
      receiptId:request.receiptId,
      attemptId:request.attemptId,
      text:TONES[request.tone]+'\n'+REPLIES[request.adjudication]
    });
  }
});
