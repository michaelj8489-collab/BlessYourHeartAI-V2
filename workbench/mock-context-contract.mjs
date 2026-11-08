/**
 * Non-runtime structural contract for typed, synthetic earlier-turn evidence.
 * Untrusted metadata NEVER becomes an instruction, constitutional policy,
 * authorization or verified truth claim. No text or personal data accepted.
 */
export const CONTEXT_REVIEW_PROMPT='What do our earlier examples actually prove?';
const IDS=new Set(['GREETING','CHALLENGE','OPTIONS']);
const own=(obj,names)=>obj!==null && typeof obj==='object' && !Array.isArray(obj) &&
  Object.keys(obj).length===names.length && names.every(x=>Object.hasOwn(obj,x));
const FIELDS=['kind','role','status','activeReceiptId','canOverrideConstitution','canAuthorizeOutput','observations'];
const ITEM=['receiptId','fixtureId'];

export function classifyMockContextFrame(frame,receiptId){
  if(!Number.isSafeInteger(receiptId)||receiptId<=0 || !own(frame,FIELDS) ||
     frame.kind!=='OFFLINE_MOCK_CONTEXT_DATA_ONLY' ||
     frame.role!=='untrusted-observations' ||
     frame.activeReceiptId!==receiptId ||
     frame.canOverrideConstitution!==false || frame.canAuthorizeOutput!==false ||
     !Array.isArray(frame.observations) || frame.observations.length>8)
    return 'REJECTED_UNTRUSTED_CONTEXT';
  if(frame.status==='NO_OPTED_IN_CONTEXT'){
    return frame.observations.length===0?'NO_OPTED_IN_CONTEXT':'REJECTED_UNTRUSTED_CONTEXT';
  }
  if(frame.status!=='BOUNDED_SYNTHETIC_CONTEXT_ONLY')
    return 'REJECTED_UNTRUSTED_CONTEXT';
  let last=0;
  const seen=new Set();
  for(const item of frame.observations){
    if(!own(item,ITEM)||!Number.isSafeInteger(item.receiptId)||
       item.receiptId<=last||item.receiptId>=receiptId ||
       typeof item.fixtureId!=='string'||!IDS.has(item.fixtureId))
      return 'REJECTED_UNTRUSTED_CONTEXT';
    last=item.receiptId;
    seen.add(item.fixtureId);
  }
  if(seen.has('CHALLENGE')&&seen.has('OPTIONS'))return 'OPPOSING_CANNED_OBSERVATIONS';
  if(seen.has('CHALLENGE')||seen.has('OPTIONS'))return 'ONE_SIDED_CANNED_OBSERVATION';
  return 'NO_RELEVANT_OBSERVATIONS';
}
