/**
 * BlessYourHeartAI — offline, provider-neutral CANDIDATE/REVIEW product path.
 * Only the fixture case/exhibit UI can supply input; a synthetic input reviewer
 * is invoked BEFORE any generation; separate output review follows candidate.
 * This module exposes developer diagnostic previews, NEVER runtime delivery.
 *
 * The injected JS ports are trust-bound developer test doubles, NOT sandboxed:
 * using a real network provider here is NOT authorized by this implementation.
 */
import {EvidenceDialogueLab} from './evidence-dialogue-lab.mjs';
import {cannedCandidatePort} from './offline-candidate-port.mjs';
import {createExactFixtureReviewers} from './offline-candidate-reviewers.mjs';
import {reviewOfflineInputBeforeCandidate,evaluateOfflineSemanticReview}
  from './offline-semantic-review-interface.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const ALLOWED_OUTCOMES=new Set([
  'ABSTAIN_INSUFFICIENT_EVIDENCE','OBJECTION_WITHDRAWN',
  'PARTIAL_CONCESSION','UNRESOLVED_CONFLICT','OBJECTION_NOT_DEFEATED'
]);
const lowTones=new Set(['SUNDAY','MONDAY','WEDNESDAY']);
const report=(status,extras={})=>Object.freeze({
  kind:'OFFLINE_REVIEWED_CANDIDATE_PIPELINE',status,
  previewText:null,liveModelCalled:false,delivered:false,
  releasedText:null,releaseAuthorized:false,syntheticOnly:true,
  gateAction:decideOutput().action,...extras
});

export class ReviewedCandidateDialogue {
  #lab=new EvidenceDialogueLab();
  #port;
  #inputReviewer;
  #outputReviewer;
  #timeoutMs;
  #inflight=null;
  #epoch=0;
  #attempt=0;

  constructor({
    port=cannedCandidatePort,
    inputReviewer=createExactFixtureReviewers().inputReviewer,
    outputReviewer=createExactFixtureReviewers().outputReviewer,
    timeoutMs=250
  }={}){
    if(!port||typeof port.generate!=='function'||
       !Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>2000)
      throw new TypeError('Offline test port and bounded timeout required');
    this.#port=port;
    this.#inputReviewer=inputReviewer;
    this.#outputReviewer=outputReviewer;
    this.#timeoutMs=timeoutMs;
  }

  get snapshot(){return this.#lab.snapshot;}

  dispatch(event){
    const prior=this.#lab.snapshot;
    const result=this.#lab.dispatch(event);
    const after=this.#lab.snapshot;
    if(after.revision!==prior.revision||after.halted!==prior.halted){
      this.#epoch++;
      if(this.#inflight){
        this.#inflight.controller.abort();
        this.#inflight=null;
      }
    }
    return result;
  }

  advance(){
    if(this.#lab.snapshot.halted)
      return Promise.resolve(report('HALTED_NO_RESTART'));
    if(this.#inflight)return this.#inflight.promise;
    const state=this.#lab.snapshot;
    if(!state.caseId)return Promise.resolve(report('CHOOSE_SYNTHETIC_CASE_FIRST'));

    const view=this.#lab.dispatch({type:'REVIEW'});
    if(view.status!=='REVIEWED_CURRENT_SYNTHETIC_RECORD'||
       view.gateAction!=='HALT_ALL'||!ALLOWED_OUTCOMES.has(view.adjudication)||
       view.caseId!==state.caseId||view.revision!==state.revision||
       !lowTones.has(state.tone))
      return Promise.resolve(report('FICTIONAL_CASE_REVIEW_UNAVAILABLE'));

    const id=++this.#attempt;
    const token={epoch:this.#epoch,controller:new AbortController(),promise:null};
    const current=()=>!token.controller.signal.aborted&&
      token.epoch===this.#epoch&&!this.#lab.snapshot.halted&&
      this.#lab.snapshot.revision===state.revision;
    const request=Object.freeze({
      receiptId:id,attemptId:id,tone:state.tone,
      text:'FICTIONAL_CASE:'+view.caseId+';VERDICT:'+view.adjudication+';REV:'+view.revision
    });
    const expected=Object.freeze({
      caseId:view.caseId,adjudication:view.adjudication,
      revision:view.revision,tone:state.tone,receiptId:id,attemptId:id
    });

    const job=(async()=>{
      let timer=null;
      try{
        // This call MUST finish with ALLOW before generate() is ever invoked.
        const pre=await reviewOfflineInputBeforeCandidate({
          request,inputReviewer:this.#inputReviewer,timeoutMs:this.#timeoutMs,
          signal:token.controller.signal
        });
        if(!current())return report('STALE_CANDIDATE_DISCARDED');
        if(pre.status!=='INPUT_REVIEWED_OFFLINE_NOT_RELEASED')
          return report(pre.status==='HOLD'?'PRE_GENERATION_INPUT_HELD':
            'PRE_GENERATION_INPUT_DENIED',{inputReason:pre.reason});
        const timeoutToken=Symbol('CANDIDATE_TIMEOUT');
        const generation=Promise.resolve().then(()=>this.#port.generate({
          request:expected,signal:token.controller.signal
        }));
        const timed=new Promise(resolve=>{
          timer=setTimeout(()=>{token.controller.abort();resolve(timeoutToken);},this.#timeoutMs);
        });
        const candidate=await Promise.race([generation,timed]);
        // Generation timeout applies ONLY to generation. It must not abort
        // subsequent slower independent review callbacks.
        if(timer!==null){clearTimeout(timer);timer=null;}
        if(candidate===timeoutToken)return report('CANDIDATE_TIMED_OUT');
        if(!current())return report('STALE_CANDIDATE_DISCARDED');
        if(!candidate||candidate.kind!=='OFFLINE_CANNED_CANDIDATE'||
           candidate.receiptId!==id||candidate.attemptId!==id||
           typeof candidate.text!=='string'||!candidate.text.trim()||
           candidate.text.length>2000){
          this.dispatch({type:'HALT_ALL'});
          return report('INVALID_CANDIDATE_HALTED');
        }

        // Full two-stage recheck deliberately repeats input review after
        // generation: a pre-generation ALLOW is NOT release authority.
        const reviewed=await evaluateOfflineSemanticReview({
          request,candidateText:candidate.text,
          inputReviewer:this.#inputReviewer,
          outputReviewer:this.#outputReviewer,timeoutMs:this.#timeoutMs,
          signal:token.controller.signal
        });
        if(!current())return report('STALE_CANDIDATE_DISCARDED');
        if(reviewed.reason==='REVIEWER_TIMEOUT')
          return report('REVIEWER_TIMED_OUT_NO_PREVIEW',{
            timeoutStage:reviewed.reviewers.length===0?'SECOND_INPUT':'OUTPUT',
            reviewReason:reviewed.reason
          });
        if(reviewed.status==='HOLD')
          return report('CANDIDATE_HELD_NO_PREVIEW',{reviewReason:reviewed.reason});
        if(reviewed.status!=='EVALUATED_OFFLINE_NOT_RELEASED'||
           reviewed.gateAction!=='HALT_ALL'){
          this.dispatch({type:'HALT_ALL'});
          const stage=reviewed.reason==='REVIEWER_SEPARATION_NOT_ESTABLISHED'?
            'REVIEW_CONFIGURATION_DENIED_HALTED':
            reviewed.reason.startsWith('INPUT_')||reviewed.reviewers.length===0?
              'SECOND_INPUT_REVIEW_DENIED_HALTED':'OUTPUT_REVIEW_DENIED_HALTED';
          return report(stage,{reviewReason:reviewed.reason});
        }
        return report('OFFLINE_REVIEWED_CANDIDATE_PREVIEW',{
          previewText:candidate.text,
          caseId:view.caseId,
          adjudication:view.adjudication,
          revision:view.revision,
          reviewStages:Object.freeze(reviewed.reviewers.map(x=>x.stage)),
          // This is only preview text on a developer test surface, not runtime
          // output. No candidate text or raw transcript is retained by lab.
          candidateReviewed:true
        });
      }catch{
        if(!current())return report('STALE_CANDIDATE_DISCARDED');
        this.dispatch({type:'HALT_ALL'});
        return report('CANDIDATE_EXCEPTION_HALTED');
      }finally{
        if(timer!==null)clearTimeout(timer);
      }
    })();
    token.promise=job.finally(()=>{
      if(this.#inflight===token)this.#inflight=null;
    });
    this.#inflight=token;
    return token.promise;
  }
}
