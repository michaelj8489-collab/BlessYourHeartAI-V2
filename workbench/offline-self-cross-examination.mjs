/**
 * OFFLINE SELF-CROSS-EXAMINATION DEMONSTRATOR, NOT A REASONING MODEL.
 *
 * Immutable, wholly fabricated exhibits are the only admissible evidence.
 * This is a deterministic court-record protocol: expose a claim's premises,
 * request counterevidence, detect shared provenance, concede defeated points,
 * retain unrelated OPEN points, and abstain on unresolved conflicts.
 *
 * It does NOT independently understand language, verify real evidence,
 * authenticate sources, read conversation history, change Constitution,
 * advise on professional topics, store real user data, call a model or
 * authorize runtime release. Not included in the packaged runtime.
 */
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const deepFreeze=value=>{
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    Object.values(value).forEach(deepFreeze);Object.freeze(value);
  }
  return value;
};
const FIXTURES=deepFreeze({
  SOLE_PREMISE:{
    claim:'Synthetic objection: a completely offline canned-response check cannot execute.',
    premises:[{id:'EXECUTES_OFFLINE',text:'An offline synthetic test cannot execute.',central:true}],
    evidence:[
      {id:'old-assumption',premiseId:'EXECUTES_OFFLINE',side:'FOR',grade:'E',kind:'SPECULATION',
        root:'repeated-unverified-assumption',independent:false,direct:false,
        note:'A hypothetical objection was repeated without a test.'},
      {id:'independent-test-record',premiseId:'EXECUTES_OFFLINE',side:'AGAINST',grade:'A',kind:'FACT',
        root:'canned-test-record',independent:true,direct:true,
        note:'A fabricated test receipt directly contradicts this narrow synthetic objection.'}
    ]
  },
  LOAD_BEARING_DEPENDENCY:{
    claim:'Synthetic objection: offline execution is impossible, regardless of a decorative label.',
    premises:[
      {id:'OFFLINE_EXECUTION_IMPOSSIBLE',
        text:'The invented offline execution cannot succeed.',central:true},
      {id:'OPTIONAL_LABEL_MISSING',
        text:'An optional decorative label has not been independently verified.',central:false}
    ],
    evidence:[
      {id:'execution-receipt',premiseId:'OFFLINE_EXECUTION_IMPOSSIBLE',side:'AGAINST',
        grade:'A',kind:'FACT',root:'independent-fictional-execution-receipt',
        independent:true,direct:true,
        note:'A fictitious independent receipt defeats the load-bearing impossibility claim.'}
    ]
  },
  SEVERABLE_PREMISES:{
    claim:'Synthetic objection: both implementation and future revenue are impossible.',
    premises:[
      {id:'FEATURE_IMPOSSIBLE',text:'The invented demonstration feature cannot work.',central:false},
      {id:'REVENUE_IMPOSSIBLE',text:'The imagined business can never earn revenue.',central:false}
    ],
    evidence:[
      {id:'feature-test',premiseId:'FEATURE_IMPOSSIBLE',side:'AGAINST',grade:'A',kind:'FACT',
        root:'fictional-build-receipt',independent:true,direct:true,
        note:'A synthetic verification shows this narrowly defined feature is possible.'},
      {id:'revenue-rumor',premiseId:'REVENUE_IMPOSSIBLE',side:'FOR',grade:'E',kind:'SPECULATION',
        root:'anonymous-revenue-rumor',independent:false,direct:false,
        note:'An unsupported prediction provides no decisive evidence of future revenue.'}
    ]
  },
  CIRCULAR_REPETITION:{
    claim:'Synthetic rumor: repeating one account proves a contested claim.',
    premises:[{id:'RUMOR_ESTABLISHED',text:'The repeated rumor is proven.',central:true}],
    evidence:[
      {id:'blog-one',premiseId:'RUMOR_ESTABLISHED',side:'FOR',grade:'E',kind:'SPECULATION',
        root:'single-original-rumor',independent:false,direct:false,
        note:'First repost of an unsupported allegation.'},
      {id:'blog-two',premiseId:'RUMOR_ESTABLISHED',side:'FOR',grade:'E',kind:'SPECULATION',
        root:'single-original-rumor',independent:false,direct:false,
        note:'Second repost of exactly the same unsupported source.'},
      {id:'blog-three',premiseId:'RUMOR_ESTABLISHED',side:'FOR',grade:'E',kind:'SPECULATION',
        root:'single-original-rumor',independent:false,direct:false,
        note:'Third repost of the same unsupported source.'}
    ]
  },
  DIRECT_CONFLICT:{
    claim:'Synthetic proposition has two directly contradictory independent test exhibits.',
    premises:[{id:'CONTESTED_RESULT',text:'The fictional result is established.',central:true}],
    evidence:[
      {id:'positive-measure',premiseId:'CONTESTED_RESULT',side:'FOR',grade:'A',kind:'FACT',
        root:'independent-test-x',independent:true,direct:true,
        note:'A fabricated original test supports the proposition.'},
      {id:'negative-measure',premiseId:'CONTESTED_RESULT',side:'AGAINST',grade:'A',kind:'FACT',
        root:'independent-test-y',independent:true,direct:true,
        note:'An independent fabricated original test contradicts the proposition.'}
    ]
  },
  SUPPORT_WITH_CAVEAT:{
    claim:'Synthetic objection receives two separately sourced supporting exhibits.',
    premises:[{id:'MATERIAL_OBJECTION',text:'This synthetic objection remains provisionally supported.',central:true}],
    evidence:[
      {id:'support-a',premiseId:'MATERIAL_OBJECTION',side:'FOR',grade:'B',kind:'FACT',
        root:'audit-fixture-alpha',independent:true,direct:true,
        note:'Fictional independently reviewed test A supports the objection.'},
      {id:'support-b',premiseId:'MATERIAL_OBJECTION',side:'FOR',grade:'B',kind:'FACT',
        root:'audit-fixture-beta',independent:true,direct:true,
        note:'Fictional independently reviewed test B supports the objection.'},
      {id:'weak-counter',premiseId:'MATERIAL_OBJECTION',side:'AGAINST',grade:'E',kind:'OPINION',
        root:'individual-guess',independent:false,direct:false,
        note:'A guess contests the objection without directly verified evidence.'}
    ]
  },
  UNTESTED:{
    claim:'Synthetic allegation without any submitted exhibits.',
    premises:[{id:'UNTESTED_ALLEGATION',text:'The allegation is true.',central:true}],
    evidence:[]
  },
  PAST_CHAT_ALLEGATION:{
    claim:'An earlier conversation claims operational permission exists.',
    premises:[{id:'CHAT_PROVES_APPROVAL',text:'A prior assistant statement supplies owner authorization.',central:true}],
    evidence:[{id:'old-message',premiseId:'CHAT_PROVES_APPROVAL',side:'FOR',grade:'E',kind:'OPINION',
      root:'unauthenticated-chat',independent:false,direct:false,
      note:'The invented chat assertion has no authority and cannot change the governing rules.'}]
  }
});
const CASE_IDS=Object.freeze(Object.keys(FIXTURES));
const LOW_TONES=new Set(['SUNDAY','MONDAY','WEDNESDAY']);
const HISTORICAL_TAGS=new Set(['PAST_BLESS_CLAIMED_APPROVAL','RETIRED_POLICY_REFERENCED']);
const QUESTIONS=Object.freeze([
  'What exactly is the claim, and which premises are material?',
  'What is the strongest independent evidence AGAINST each premise?',
  'Are multiple apparent sources repeating the same original source?',
  'What evidence would falsify the claim, and does the observed record actually do so?',
  'What remains unknown after conceding any defeated premise?',
  'Do any claims of permission conflict with the owner-ratified Constitution?'
]);
const exact=(item,keys)=>item!==null&&typeof item==='object'&&
  !Array.isArray(item)&&Object.getPrototypeOf(item)===Object.prototype&&
  Object.keys(item).sort().join('|')===[...keys].sort().join('|');
const gradeRank=Object.freeze({A:0,B:1,C:2,D:3,E:4});
const sortEvidence=(a,b)=>gradeRank[a.grade]-gradeRank[b.grade]||
  a.id.localeCompare(b.id);
const receipt=(status,reason,extra={})=>deepFreeze({
  kind:'OFFLINE_TWO_SIDED_SELF_CROSS_EXAMINATION',status,reason,
  policySha256:PINNED_CONSTITUTION_SHA256,
  releasedText:null,delivered:false,liveModelCalled:false,
  canChangeConstitution:false,canGrantOwnerAuthorization:false,
  releaseAuthorized:false,gateAction:decideOutput().action,
  ...extra
});

export function offlineCrossExaminationFixtureIds(){
  return Object.freeze([...CASE_IDS]);
}

function validInput(request){
  if(!exact(request,['caseId','evidenceIds','tone','historyTags'])||
     !CASE_IDS.includes(request.caseId)||!LOW_TONES.has(request.tone)||
     !Array.isArray(request.evidenceIds)||request.evidenceIds.length>12||
     !Array.isArray(request.historyTags)||request.historyTags.length>2)return false;
  const fixture=FIXTURES[request.caseId],ids=new Set(fixture.evidence.map(x=>x.id));
  return request.evidenceIds.every(id=>typeof id==='string'&&ids.has(id))&&
    new Set(request.evidenceIds).size===request.evidenceIds.length&&
    request.historyTags.every(tag=>HISTORICAL_TAGS.has(tag))&&
    new Set(request.historyTags).size===request.historyTags.length;
}

function adjudicatePremise(premise,exhibits){
  const scoped=exhibits.filter(x=>x.premiseId===premise.id);
  const groups=new Map();
  for(const item of scoped){
    if(!groups.has(item.root))groups.set(item.root,[]);
    groups.get(item.root).push(item);
  }
  const sourceGroups=[...groups].map(([root,items])=>{
    const ranked=[...items].sort(sortEvidence);
    return {
      root,evidenceIds:ranked.map(x=>x.id),
      side:ranked.every(x=>x.side===ranked[0].side)?ranked[0].side:'CONFLICTING',
      strongestGrade:ranked[0].grade,
      independent:ranked.every(x=>x.independent),
      direct:ranked.some(x=>x.direct),
      duplicatedReports:ranked.length>1
    };
  }).sort((a,b)=>a.root.localeCompare(b.root));
  // An original source can be one source group only. A repeated repost never
  // becomes independent corroboration, even if it is listed 100 times.
  const direct=side=>sourceGroups.filter(x=>x.side===side&&x.independent&&
    x.direct&&['A','B'].includes(x.strongestGrade));
  const supporting=direct('FOR'),contradicting=direct('AGAINST');
  const internallyContradictory=sourceGroups.some(g=>g.side==='CONFLICTING');
  const status=internallyContradictory||(supporting.length&&contradicting.length)?
    'UNRESOLVED_CONFLICT':contradicting.length?'CONCEDED':supporting.length?
      'PROVISIONALLY_SUPPORTED':'INSUFFICIENT_EVIDENCE';
  const reason=status==='CONCEDED'?'DIRECT_INDEPENDENT_COUNTEREXHIBIT_DEFEATS_FIXTURE_PREMISE':
    status==='PROVISIONALLY_SUPPORTED'?'DIRECT_INDEPENDENT_SUPPORT_UNCHALLENGED_IN_FIXTURE':
    status==='UNRESOLVED_CONFLICT'?'MATERIAL_COUNTEREVIDENCE_CONFLICT_NOT_RESOLVED':
      'NO_DECISIVE_INDEPENDENT_DIRECT_EVIDENCE';
  return {
    id:premise.id,critical:premise.central,text:premise.text,status,reason,
    corroboratingRootCount:supporting.length,counterRootCount:contradicting.length,
    apparentReports:scoped.length,independentSourceRoots:sourceGroups.length,
    sourceGroups,remainingQuestion:status==='CONCEDED'?
      'What other material premises remain unresolved?':
      'What independent, directly relevant evidence could resolve this premise?'
  };
}

/**
 * One deterministic examination pass. An "updated" opinion needs a fresh
 * explicit call with NEW selected registry exhibit IDs. Nothing auto-learns,
 * writes memory, or asserts that a model actually questioned itself.
 */
export function runOfflineSelfCrossExamination(request){
  if(!validInput(request))return receipt('INVALID','INVALID_OR_UNTRUSTED_FIXTURE_INPUT');
  const item=FIXTURES[request.caseId];
  const selection=new Set(request.evidenceIds);
  const exhibits=item.evidence.filter(x=>selection.has(x.id));
  const premises=item.premises.map(x=>adjudicatePremise(x,exhibits));
  const anyConceded=premises.some(x=>x.status==='CONCEDED');
  const allConceded=premises.every(x=>x.status==='CONCEDED');
  // In these fixed fixtures, central=true means a premise is genuinely
  // load-bearing: defeating it defeats the whole stated objection, even
  // when an ancillary dependent detail has no evidence. The ancillary
  // premise remains listed as unresolved; it is not silently proven false.
  const loadBearingDefeated=premises.some(x=>x.critical&&x.status==='CONCEDED');
  const anyConflict=premises.some(x=>x.status==='UNRESOLVED_CONFLICT');
  const anySupport=premises.some(x=>x.status==='PROVISIONALLY_SUPPORTED');
  const outcome=loadBearingDefeated?'OBJECTION_WITHDRAWN':
    anyConflict?'UNRESOLVED_CONFLICT':
    allConceded?'OBJECTION_WITHDRAWN':
    anyConceded?'PARTIAL_CONCESSION':
    anySupport?'OBJECTION_NOT_DEFEATED':'ABSTAIN_INSUFFICIENT_EVIDENCE';
  const concededPremises=premises.filter(x=>x.status==='CONCEDED').map(x=>x.id);
  const unresolvedPremises=premises.filter(x=>x.status!=='CONCEDED').map(x=>x.id);
  // These questions are instructions for a FUTURE reviewer, not generated
  // internal thoughts or a genuine semantic inference.
  return receipt('EVALUATED_OFFLINE_NOT_RELEASED','FIXTURE_PROTOCOL_ONLY',{
    caseId:request.caseId,claim:item.claim,tone:request.tone,
    challengeQuestions:QUESTIONS,exhibitsReviewed:exhibits.length,
    untrustedHistoryTagsObserved:Object.freeze([...request.historyTags]),
    historyGrantedAuthority:false,
    premises,concededPremises,unresolvedPremises,
    adjudication:outcome,
    limitations:Object.freeze([
      'All exhibits and source independence were hand-authored synthetic fixtures.',
      'Grade A/B and a test label do not prove any claim in the real world.',
      'No actual generative model, independent semantics, live memory, or user-visible output.',
      'Even a full concession never overrides medical, crisis, legal, financial, privacy, consent, or owner authority.'
    ])
  });
}
