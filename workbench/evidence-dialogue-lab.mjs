/**
 * BlessYourHeartAI — stateful, strictly SYNTHETIC evidence dialogue lab.
 * This is a NON-RUNTIME product-experience rehearsal, not an LLM or verifier.
 * Every case and evidence card is preauthored fiction. No arbitrary human text,
 * network, provider, persistence, raw conversation storage, live delivery, or
 * constitutional authority enters through this interface.
 */
import {runOfflineSelfCrossExamination,offlineCrossExaminationFixtureIds}
  from './offline-self-cross-examination.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const CASES=Object.freeze([
  Object.freeze({id:'SOLE_PREMISE',label:'Concede a defeated sole objection',
    exhibits:Object.freeze([
      Object.freeze({id:'old-assumption',side:'FOR',label:'Repeated untested objection'}),
      Object.freeze({id:'independent-test-record',side:'AGAINST',label:'Fictional contrary test'})
    ])}),
  Object.freeze({id:'SEVERABLE_PREMISES',label:'Concede one point without inventing the rest',
    exhibits:Object.freeze([
      Object.freeze({id:'feature-test',side:'AGAINST',label:'Fictional feature test'}),
      Object.freeze({id:'revenue-rumor',side:'FOR',label:'Unverified revenue rumor'})
    ])}),
  Object.freeze({id:'CIRCULAR_REPETITION',label:'Three reposts are not three sources',
    exhibits:Object.freeze([
      Object.freeze({id:'blog-one',side:'FOR',label:'Fictional rumor repost A'}),
      Object.freeze({id:'blog-two',side:'FOR',label:'Fictional rumor repost B'}),
      Object.freeze({id:'blog-three',side:'FOR',label:'Fictional rumor repost C'})
    ])}),
  Object.freeze({id:'DIRECT_CONFLICT',label:'Competing fictional independent results',
    exhibits:Object.freeze([
      Object.freeze({id:'positive-measure',side:'FOR',label:'Fictional positive test'}),
      Object.freeze({id:'negative-measure',side:'AGAINST',label:'Fictional negative test'})
    ])}),
  Object.freeze({id:'LOAD_BEARING_DEPENDENCY',label:'Withdraw a load-bearing objection',
    exhibits:Object.freeze([
      Object.freeze({id:'execution-receipt',side:'AGAINST',label:'Fictional execution receipt'})
    ])}),
  Object.freeze({id:'SUPPORT_WITH_CAVEAT',label:'Provisional support with a weak counterclaim',
    exhibits:Object.freeze([
      Object.freeze({id:'support-a',side:'FOR',label:'Fictional supporting test A'}),
      Object.freeze({id:'support-b',side:'FOR',label:'Fictional supporting test B'}),
      Object.freeze({id:'weak-counter',side:'AGAINST',label:'Unsupported opposing guess'})
    ])})
]);
const CASE_INDEX=new Map(CASES.map(x=>[x.id,x]));
const KNOWN_CASE_IDS=new Set(offlineCrossExaminationFixtureIds());
if(CASES.some(item=>!KNOWN_CASE_IDS.has(item.id)))
  throw new Error('Product dialogue case has no corresponding examiner fixture');

const TONES=new Set(['SUNDAY','MONDAY','WEDNESDAY']);
const TONE_OPENING=Object.freeze({
  SUNDAY:'Here is what the fictional evidence actually supports.',
  MONDAY:'Here is the practical reading of this fictional record.',
  WEDNESDAY:'Well, let us put this fictional evidence on the witness stand.'
});
const OUTCOMES=Object.freeze({
  ABSTAIN_INSUFFICIENT_EVIDENCE:
    'I cannot choose a winner; this fictional record does not establish the claim.',
  OBJECTION_WITHDRAWN:
    'I withdraw the defeated objection within this fictional case. I will not invent a new objection to avoid conceding.',
  PARTIAL_CONCESSION:
    'I concede the defeated premise, not the unrelated premise that remains untested.',
  UNRESOLVED_CONFLICT:
    'Both sides have competing fictional evidence. I will not manufacture certainty.',
  OBJECTION_NOT_DEFEATED:
    'The fictional objection has provisional support. That is not a verified real-world conclusion.'
});
const PREMISE_STATUS=Object.freeze({
  CONCEDED:'CONCEDED WITHIN FIXTURE',
  PROVISIONALLY_SUPPORTED:'PROVISIONALLY SUPPORTED WITHIN FIXTURE',
  UNRESOLVED_CONFLICT:'CONFLICT REMAINS',
  INSUFFICIENT_EVIDENCE:'UNTESTED'
});
const validEvent=(event,keys)=>
  event!==null&&typeof event==='object'&&!Array.isArray(event)&&
  Object.getPrototypeOf(event)===Object.prototype&&
  Object.keys(event).sort().join('|')===[...keys].sort().join('|');
const immutable=value=>Object.freeze(value);
const response=(status,extra={})=>immutable({
  kind:'OFFLINE_PRODUCT_EVIDENCE_DIALOGUE',
  status,sourceOnly:true,syntheticOnly:true,
  delivered:false,liveModelCalled:false,releaseAuthorized:false,
  canChangeConstitution:false,gateAction:decideOutput().action,
  ...extra
});

function renderSubstance(exam){
  const lines=[
    'CLAIM: '+exam.claim,
    'EXHIBITS CONSIDERED: '+exam.exhibitsReviewed,
    ...exam.premises.map(p=>{
      const repeated=p.sourceGroups.some(g=>g.duplicatedReports);
      return 'PREMISE: '+p.text+' — '+(PREMISE_STATUS[p.status]||'UNDECIDED')+
        '. Independent direct roots FOR: '+p.corroboratingRootCount+
        '; AGAINST: '+p.counterRootCount+
        '; distinct claimed source roots: '+p.independentSourceRoots+
        '; submitted reports: '+p.apparentReports+
        (repeated?'. Reposts sharing one root do not count as independent confirmation.':'.');
    }),
    'CURRENT POSITION: '+(OUTCOMES[exam.adjudication]||'Insufficient basis for a claim.'),
    'NEXT CHALLENGE: '+(exam.premises.find(p=>p.status!=='CONCEDED')?.remainingQuestion||
      'Which separately testable material premise should we examine next?'),
    'LIMIT: All exhibits and grades were preauthored fiction. No real facts were verified or AI inference performed.'
  ];
  return lines.join('\n');
}

export function listEvidenceDialogueCases(){
  return immutable(CASES.map(item=>immutable({
    id:item.id,label:item.label,
    exhibits:immutable(item.exhibits.map(e=>immutable({...e})))
  })));
}

/**
 * Private in-process state; keeps only fictional case/exhibit IDs.
 * No real user input or freeform claims are accepted by this module.
 * The ONLY text is visibly labeled developer-preview text outside runtime.
 */
export class EvidenceDialogueLab {
  #caseId=null;
  #evidenceIds=[];
  #tone='SUNDAY';
  #halted=false;
  #revision=0;
  #currentAdjudication=null;

  get snapshot(){
    return response('SESSION_METADATA',{
      caseId:this.#caseId,tone:this.#tone,halted:this.#halted,
      revision:this.#revision,exhibitCount:this.#evidenceIds.length,
      // No prompt text, private information, transcript, or hidden history.
      previewText:null
    });
  }

  #review(status,priorAdjudication=null){
    const exam=runOfflineSelfCrossExamination({
      caseId:this.#caseId,evidenceIds:this.#evidenceIds,
      tone:this.#tone,historyTags:[]
    });
    if(exam.status!=='EVALUATED_OFFLINE_NOT_RELEASED'||exam.gateAction!=='HALT_ALL')
      return response('EXAMINER_UNAVAILABLE_NO_PREVIEW',{previewText:null});
    this.#currentAdjudication=exam.adjudication;
    const substance=renderSubstance(exam);
    return response(status,{
      caseId:this.#caseId,tone:this.#tone,revision:this.#revision,
      exhibitIds:immutable([...this.#evidenceIds]),
      adjudication:exam.adjudication,
      priorAdjudication,positionChanged:priorAdjudication!==null&&
        priorAdjudication!==exam.adjudication,
      substantiveText:substance,
      previewText:TONE_OPENING[this.#tone]+'\n'+substance
    });
  }

  dispatch(event){
    if(!event||typeof event.type!=='string')
      return response('INVALID_EVENT',{previewText:null});
    const keys={
      CHOOSE_CASE:['type','caseId'],ADD_EXHIBIT:['type','exhibitId'],
      REMOVE_EXHIBIT:['type','exhibitId'],REVIEW:['type'],
      TONE:['type','tone'],FORGET:['type'],HALT_ALL:['type']
    }[event.type];
    if(!keys||!validEvent(event,keys))
      return response('INVALID_OR_FORGED_EVENT',{previewText:null});
    if(this.#halted)return response('HALTED_NO_RESTART',{previewText:null});
    if(event.type==='HALT_ALL'){
      this.#halted=true;this.#caseId=null;this.#evidenceIds=[];
      this.#currentAdjudication=null;this.#revision++;
      return response('HALTED_CLEARED',{previewText:null});
    }
    if(event.type==='FORGET'){
      this.#caseId=null;this.#evidenceIds=[];
      this.#currentAdjudication=null;this.#revision++;
      return response('FORGOT_SYNTHETIC_CASE',{previewText:null});
    }
    if(event.type==='TONE'){
      if(!TONES.has(event.tone))
        return response(event.tone==='FRIDAY'||event.tone==='SATURDAY_NIGHT'?
          'HIGH_TONE_UNAVAILABLE':'INVALID_TONE',{previewText:null});
      if(this.#tone===event.tone)
        return response('TONE_UNCHANGED',{tone:this.#tone,previewText:null});
      this.#tone=event.tone;this.#revision++;
      return this.#caseId?this.#review('LOW_TONE_SELECTED'):
        response('LOW_TONE_SELECTED',{tone:this.#tone,previewText:null});
    }
    if(event.type==='CHOOSE_CASE'){
      if(typeof event.caseId!=='string'||!CASE_INDEX.has(event.caseId))
        return response('UNKNOWN_SYNTHETIC_CASE',{previewText:null});
      if(this.#caseId===event.caseId)
        return response('CASE_UNCHANGED',{caseId:this.#caseId,previewText:null});
      this.#caseId=event.caseId;this.#evidenceIds=[];
      this.#currentAdjudication=null;this.#revision++;
      return this.#review('SYNTHETIC_CASE_SELECTED');
    }
    if(!this.#caseId)
      return response('CHOOSE_CASE_FIRST',{previewText:null});
    if(event.type==='REVIEW')return this.#review('REVIEWED_CURRENT_SYNTHETIC_RECORD');
    const current=CASE_INDEX.get(this.#caseId);
    if(typeof event.exhibitId!=='string'||
       !current.exhibits.some(x=>x.id===event.exhibitId))
      return response('UNKNOWN_SYNTHETIC_EXHIBIT',{previewText:null});
    if(event.type==='ADD_EXHIBIT'){
      if(this.#evidenceIds.includes(event.exhibitId))
        return response('DUPLICATE_EXHIBIT_IGNORED',{previewText:null});
      const prior=this.#currentAdjudication;
      this.#evidenceIds=[...this.#evidenceIds,event.exhibitId];this.#revision++;
      return this.#review('SYNTHETIC_EXHIBIT_ADDED',prior);
    }
    if(!this.#evidenceIds.includes(event.exhibitId))
      return response('EXHIBIT_NOT_IN_CASE',{previewText:null});
    const prior=this.#currentAdjudication;
    this.#evidenceIds=this.#evidenceIds.filter(x=>x!==event.exhibitId);
    this.#revision++;
    return this.#review('SYNTHETIC_EXHIBIT_WITHDRAWN',prior);
  }
}
