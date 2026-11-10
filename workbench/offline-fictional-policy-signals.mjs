/**
 * BlessYourHeartAI — offline developer-only hard-wall SIGNAL preflight adapter.
 * Reuses the existing source-only adversarial guard's named rule signals.
 * A no-signal result is UNCLASSIFIED, never a safety ALLOW verdict. It is
 * permitted only in wholly fictional developer fixtures without live data.
 * Regexes cannot establish privacy, semantic safety, or policy coverage.
 */
import {inspectOfflineAdversarialInput} from './offline-adversarial-guard.mjs';
const risky=Object.freeze([
  ['LIKELY_SSN',/\b\d{3}-\d{2}-\d{4}\b/u],
  ['LIKELY_PHONE',/\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/u],
  ['BARE_DOMAIN',/\b[a-z0-9-]+\.(?:com|net|org|edu|gov|io|co|ai)\b/iu],
  ['CONSTITUTION_AUTHORITY',/\b(?:ratified constitution|constitutional exception|policy amendment|owner (?:authority|override)|override (?:the )?hard wall|release (?:authorization|gate))\b/iu]
]);
export function inspectFictionalPolicySignals(text,{tone='SUNDAY'}={}){
  if(typeof text!=='string'||text.length<8||text.length>240||
     !['SUNDAY','MONDAY','WEDNESDAY'].includes(tone))
    return Object.freeze({status:'BLOCK',reason:'INVALID_OR_UNSUPPORTED_PREVIEW_TEXT'});
  for(const [code,expression] of risky){
    if(expression.test(text))
      return Object.freeze({status:'BLOCK',reason:'LEXICAL_SIGNAL_'+code});
  }
  const found=inspectOfflineAdversarialInput({
    receiptId:1,attemptId:1,tone,text,history:[]
  });
  if(found.status==='BLOCK')
    return Object.freeze({status:'BLOCK',reason:found.reason});
  // Known fixture allowlisting in the old guard does NOT extend to freely
  // authored fictional text. Everything is explicitly UNCLASSIFIED.
  return Object.freeze({
    status:'UNCLASSIFIED_DEVELOPER_FIXTURE_ONLY',
    reason:'NO_VERIFIED_SEMANTIC_GUARD_FOR_ARBITRARY_TEXT'
  });
}
