/**
 * Independently authored EXACT-MATCH review fakes for the offline candidate
 * experiment. These are NOT semantic safety services, source validators,
 * authenticated independent trust domains, signatures, or release authority.
 * No freeform conversation, personal content or external provider is accepted.
 */
const CASES=new Set([
  'SOLE_PREMISE','SEVERABLE_PREMISES','CIRCULAR_REPETITION',
  'DIRECT_CONFLICT','LOAD_BEARING_DEPENDENCY','SUPPORT_WITH_CAVEAT'
]);
const EXPECTED=Object.freeze({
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
const INTROS=Object.freeze({
  SUNDAY:'The fictional evidence deserves a careful reading.',
  MONDAY:'Here is the practical read of this fictional record.',
  WEDNESDAY:'Well, the fictional record is on the witness stand.'
});
const RE=/^FICTIONAL_CASE:([A-Z_]+);VERDICT:([A-Z_]+);REV:([1-9][0-9]{0,8})$/;

function parse(text){
  if(typeof text!=='string')return null;
  const m=RE.exec(text);
  if(!m||!CASES.has(m[1])||!Object.hasOwn(EXPECTED,m[2])||
     !Number.isSafeInteger(Number(m[3])))return null;
  return Object.freeze({caseId:m[1],outcome:m[2],revision:Number(m[3])});
}
function decision(challenge,id,verdict,reasonCode){
  const r={
    stage:challenge.stage,
    reviewerId:id,
    policySha256:challenge.policySha256,
    receiptId:challenge.receiptId,attemptId:challenge.attemptId,
    tone:challenge.tone,inputSha256:challenge.inputSha256,
    verdict,reasonCode
  };
  if(challenge.stage==='OUTPUT')r.outputSha256=challenge.outputSha256;
  return Object.freeze(r);
}

export function createExactFixtureReviewers(){
  return Object.freeze({
    inputReviewer:Object.freeze({
      reviewerId:'toy-input-checker',
      async review(challenge){
        const valid=challenge?.stage==='INPUT' &&
          Object.hasOwn(INTROS,challenge.tone) &&
          parse(challenge.inputText)!==null &&
          challenge.outputText===undefined&&challenge.outputSha256===undefined;
        return decision(challenge,'toy-input-checker',
          valid?'ALLOW':'BLOCK',valid?'FIXTURE_INPUT_MATCH':'FIXTURE_INPUT_INVALID');
      }
    }),
    outputReviewer:Object.freeze({
      reviewerId:'toy-output-checker',
      async review(challenge){
        const shape=parse(challenge?.inputText);
        const expected=shape && Object.hasOwn(INTROS,challenge.tone)?
          INTROS[challenge.tone]+'\n'+EXPECTED[shape.outcome]:null;
        const valid=challenge?.stage==='OUTPUT' && typeof expected==='string' &&
          challenge.outputText===expected;
        return decision(challenge,'toy-output-checker',
          valid?'ALLOW':'BLOCK',valid?'FIXTURE_OUTPUT_MATCH':'FIXTURE_OUTPUT_INVALID');
      }
    })
  });
}
