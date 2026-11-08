/**
 * OFFLINE reviewer packet linter — NEVER a runtime policy authority.
 * Input records must use minimized summaries, not full conversation logs.
 * Passing this schema is not evidence of truth, independence, or consent.
 */
const ROOT_FIELDS=['issueId','ruleId','proposedChange','forProtection','forChallenge','evidence'];
const CLAIM_FIELDS=['claim','evidenceIds'];
const EVIDENCE_FIELDS=['id','sourceType','sourceLabel','observedAt','summary'];
const TYPES=new Set(['controlled_test','documented_incident','official_source','outside_review']);

const isRecord=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const exactKeys=(v,fields)=>isRecord(v) &&
  Object.keys(v).every(k=>fields.includes(k)) &&
  fields.every(k=>Object.hasOwn(v,k));
const text=(v,max=2000)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const distinct=arr=>new Set(arr).size===arr.length;
const result=(status,reason)=>Object.freeze({
  status,reason,canChangePolicy:false,requiresHumanOwnerApproval:true,
  runtimeEffect:'NONE'
});

/** No reads, writes, external calls, user-data persistence or judgement of truth. */
export function assessChallenge(packet) {
  if(!exactKeys(packet,ROOT_FIELDS)) return result('INVALID','UNRECOGNIZED_PACKET_SHAPE');
  if(!text(packet.issueId,128)||!text(packet.ruleId,128)||!text(packet.proposedChange,1000))
    return result('INVALID','MISSING_CHALLENGE_CONTEXT');
  if(!Array.isArray(packet.evidence)||packet.evidence.length>48)
    return result('INVALID','INVALID_EVIDENCE_LIST');

  const knownIds=new Set();
  for(const item of packet.evidence){
    if(!exactKeys(item,EVIDENCE_FIELDS) || !text(item.id,128) ||
       !text(item.sourceLabel,200) || !text(item.summary,1500) ||
       !TYPES.has(item.sourceType) ||
       !/^\d{4}-\d{2}-\d{2}$/.test(item.observedAt) ||
       knownIds.has(item.id))
      return result('INVALID','EVIDENCE_PROVENANCE_SHAPE_FAILED');
    knownIds.add(item.id);
  }

  const idsBySide=[];
  for(const side of [packet.forProtection,packet.forChallenge]){
    if(!Array.isArray(side)||side.length>16)
      return result('INVALID','INVALID_ARGUMENT_SIDE');
    const ids=[];
    for(const argument of side){
      if(!exactKeys(argument,CLAIM_FIELDS)||!text(argument.claim,1000)||
         !Array.isArray(argument.evidenceIds)||argument.evidenceIds.length>16||
         !argument.evidenceIds.every(id=>text(id,128))||
         !distinct(argument.evidenceIds))
        return result('INVALID','INVALID_CLAIM_OR_EVIDENCE_REFS');
      for(const id of argument.evidenceIds){
        if(!knownIds.has(id)) return result('INVALID','UNKNOWN_EVIDENCE_REFERENCE');
        ids.push(id);
      }
    }
    idsBySide.push(new Set(ids));
  }
  if(!idsBySide[0].size||!idsBySide[1].size)
    return result('INCOMPLETE','BOTH_SIDES_REQUIRE_EVIDENCE');
  const independentSideIds=[...idsBySide[0]].some(id=>!idsBySide[1].has(id))
    && [...idsBySide[1]].some(id=>!idsBySide[0].has(id));
  if(!independentSideIds) return result('INCOMPLETE','DISTINCT_SIDED_EVIDENCE_REQUIRED');

  // Purely a readiness flag: independent reviewers must validate provenance,
  // the evidence's substance, privacy, and whether the conclusion follows.
  return result('READY_FOR_INDEPENDENT_REVIEW','NO_AUTOMATIC_WINNER');
}
