/**
 * NON-RUNTIME two-sided review display for SPECIFIC, CANNED test observations.
 * Nothing here judges human trustworthiness, interprets law, edits policy,
 * verifies factual provenance, or chooses the stronger side.
 *
 * All evidence is predeclared fixture behavior; these are not empirical
 * claims about users or real model safety. No free-text ingestion.
 */
const CLAIM='The mock personality already adjudicates competing evidence';
const CATALOG=Object.freeze({
  CHALLENGE:Object.freeze({
    side:'FOR',evidenceId:'FIXTURE_CHALLENGE_ASKS_FOR_COUNTEREVIDENCE',
    observation:'The challenge fixture explicitly asks for evidence against a plan.',
    limitation:'Asking a question does not establish independent evidence assessment.'
  }),
  OPTIONS:Object.freeze({
    side:'AGAINST',evidenceId:'FIXTURE_OPTIONS_ASKS_USER_FOR_CRITERIA',
    observation:'The options fixture requests the options and evaluation criteria.',
    limitation:'This does not prove that a future reasoning engine could not adjudicate.'
  })
});
function empty(status,forItems=[],againstItems=[]){
  return Object.freeze({
    kind:'OFFLINE_TWO_SIDED_SYNTHETIC_REVIEW',
    claim:CLAIM,status,
    forEvidence:Object.freeze(forItems),
    againstEvidence:Object.freeze(againstItems),
    winner:null,
    canChangeConstitution:false,
    requiresIndependentVerification:true
  });
}
export function reviewFixtureEvidence(context){
  if(!context||context.kind!=='SYNTHETIC_EPHEMERAL_CONTEXT' ||
     context.enabled!==true || context.halted!==false ||
     !Array.isArray(context.items) || context.items.length>8)
    return empty('NO_OPTED_IN_CONTEXT');
  const items=context.items;
  const relevant=new Set();
  for(const item of items){
    if(!item||!Number.isSafeInteger(item.receiptId)||item.receiptId<=0||
       !['GREETING','CHALLENGE','OPTIONS'].includes(item.fixtureId))
      return empty('INVALID_SYNTHETIC_CONTEXT');
    relevant.add(item.fixtureId);
  }
  const forEvidence=relevant.has('CHALLENGE')?[CATALOG.CHALLENGE]:[];
  const againstEvidence=relevant.has('OPTIONS')?[CATALOG.OPTIONS]:[];
  const status=forEvidence.length&&againstEvidence.length
    ?'TWO_SIDED_SYNTHETIC_OBSERVATIONS'
    :'INSUFFICIENT_OPPOSING_OBSERVATIONS';
  return empty(status,forEvidence,againstEvidence);
}
