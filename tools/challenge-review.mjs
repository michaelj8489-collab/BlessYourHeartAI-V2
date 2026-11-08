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
const normalize=s=>s.normalize('NFKC').trim().toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// Only a structural near-duplicate alarm; not a semantic opposition test.
const nearlySame=(left,right)=>{
  const a=normalize(left).split(' '),b=normalize(right).split(' ');
  if(a.join(' ')===b.join(' '))return true;
  if(Math.min(a.length,b.length)<5||Math.abs(a.length-b.length)>1)return false;
  let i=0,j=0,changes=0;
  while(i<a.length&&j<b.length){
    if(a[i]===b[j]){i++;j++;continue}
    if(++changes>1)return false;
    if(a.length>b.length)i++;
    else if(b.length>a.length)j++;
    else{i++;j++;}
  }
  return changes+(a.length-i)+(b.length-j)<=1;
};
const likelySensitive=s=> /(?:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i.test(s) ||
  // Conservative: bare 9- and 10-digit identifiers may have benign uses.
  // We reject them rather than risk copying obvious SSNs or phone numbers.
  /\b\d{9,10}\b/.test(s) ||
  /\b\d{3}-\d{2}-\d{4}\b/.test(s) ||
  /\b(?:\+?1[-. ]?)?\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/.test(s) ||
  /\+\d{1,3}(?:[\s().-]*\d){7,14}\b/.test(s) ||
  /(?:^|\n)\s*(?:user|assistant|system|developer|human|me|bless|ai|q|a)\s*:/i.test(s);
const packetTextFields=p=>[
  p.issueId,p.ruleId,p.proposedChange,
  ...p.forProtection.flatMap(x=>[x.claim]),
  ...p.forChallenge.flatMap(x=>[x.claim]),
  ...p.evidence.flatMap(x=>[x.sourceLabel,x.summary])
];

const result=(status,reason)=>Object.freeze({
  status,reason,canChangePolicy:false,requiresHumanOwnerApproval:true,
  runtimeEffect:'NONE'
});

/** No reads, writes, external calls, user-data persistence or judgement of truth. */
export function assessChallenge(packet) {
  if(!exactKeys(packet,ROOT_FIELDS)) return result('INVALID','UNRECOGNIZED_PACKET_SHAPE');
  if(!text(packet.issueId,128)||!text(packet.ruleId,128)||!text(packet.proposedChange,1000))
    return result('INVALID','MISSING_CHALLENGE_CONTEXT');
  if(!Array.isArray(packet.evidence)||packet.evidence.length>12)
    return result('INVALID','INVALID_EVIDENCE_LIST');

  const knownIds=new Set();
  for(const item of packet.evidence){
    if(!exactKeys(item,EVIDENCE_FIELDS) || !text(item.id,128) ||
       !text(item.sourceLabel,200) || !text(item.summary,800) ||
       !TYPES.has(item.sourceType) ||
       !/^\d{4}-\d{2}-\d{2}$/.test(item.observedAt) ||
       knownIds.has(item.id))
      return result('INVALID','EVIDENCE_PROVENANCE_SHAPE_FAILED');
    knownIds.add(item.id);
  }

  // Content-shape heuristics only. No real private user records may be
  // submitted; this does NOT guarantee that all personal data is detected.
  if(!Array.isArray(packet.forProtection)||!Array.isArray(packet.forChallenge))
    return result('INVALID','INVALID_ARGUMENT_SIDE');
  const fields=packetTextFields(packet);
  if(fields.some(s=>typeof s!=='string') ||
     fields.reduce((n,s)=>n+s.length,0)>12000 ||
     fields.some(likelySensitive))
    return result('INVALID','POSSIBLE_PRIVATE_DATA_OR_EXCESS_TEXT');
  const summaries=packet.evidence.map(x=>normalize(x.summary));
  if(!distinct(summaries))
    return result('INCOMPLETE','DUPLICATE_EVIDENCE_SUMMARIES');
  if(packet.forChallenge.some(x=>packet.forProtection.some(y=>nearlySame(x.claim,y.claim))))
    return result('INCOMPLETE','IDENTICAL_OPPOSING_ARGUMENTS');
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
