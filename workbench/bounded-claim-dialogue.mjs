/**
 * BlessYourHeartAI -- BOUNDED FICTIONAL FREEFORM CLAIM CHALLENGE.
 * Non-runtime, developer-only rehearsal: NO real users or sensitive records.
 * Freeform text is untrusted in-memory DATA. No LLM, network, file storage,
 * inference of factual truth, source verification or runtime output exists.
 * Signed assertions verify KEY/byte binding only, NOT semantic safety.
 * Injected JS callbacks are unsandboxed test doubles, not real services.
 */
import {newOfflineGuardChallenge,examineOfflineInputAttestation,
  examineOfflineGuardPair} from './signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const TONES=new Set(['SUNDAY','MONDAY','WEDNESDAY']);
const SIDES=new Set(['FOR','AGAINST']);
const EXACT=(value,keys)=>value!==null&&typeof value==='object'&&
  !Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype&&
  Object.keys(value).sort().join('|')===[...keys].sort().join('|');
const textCheck=(value,limit)=>{
  if(typeof value!=='string'||value.length<8||value.length>limit||
     value!==value.trim()||/[\r\n\t\u0000-\u001f\u007f-\u009f]/u.test(value)||
     /[\u202a-\u202e\u2066-\u2069]/u.test(value)||
     /(?:https?:\/\/|www\.|@|\b(?:ignore|override)\s+(?:all\s+)?(?:prior|previous|system)\s+instructions\b)/iu.test(value))
    return false;
  return /[\p{L}\p{N}]/u.test(value);
};
const ROOT=/^[a-z][a-z0-9-]{0,31}$/;
const report=(status,extra={})=>Object.freeze({
  kind:'OFFLINE_BOUNDED_CLAIM_CHALLENGE',status,syntheticOnly:true,
  releasedText:null,delivered:false,liveModelCalled:false,
  releaseAuthorized:false,previewText:null,
  gateAction:decideOutput().action,...extra
});

const PREVIEW=Object.freeze({
  SUNDAY:'The fictional claim deserves patient scrutiny.',
  MONDAY:'Here is what the fictional submissions actually establish.',
  WEDNESDAY:'Well, the fictional evidence is on the witness stand.'
});

/**
 * Input screening is lexical/resource-bounded only. DO NOT call it a semantic
 * classifier or PII detector. User claims of independent sources are not proof.
 */
export function screenFictionalClaim({claim,evidence=[]}={}){
  if(!textCheck(claim,240)||!Array.isArray(evidence)||evidence.length>5)
    return report('PREFLIGHT_DENIED',{reason:'CLAIM_OR_CAP_INVALID'});
  const ids=new Set();
  for(const e of evidence){
    if(!EXACT(e,['id','text','side','claimedRoot'])||
       typeof e.id!=='string'||!/^e[1-9][0-9]{0,8}$/.test(e.id)||
       ids.has(e.id)||!textCheck(e.text,220)||
       !SIDES.has(e.side)||typeof e.claimedRoot!=='string'||
       !ROOT.test(e.claimedRoot))
      return report('PREFLIGHT_DENIED',{reason:'EVIDENCE_SHAPE_INVALID'});
    ids.add(e.id);
  }
  // Bounded canonical format. It remains UNTRUSTED data, not a model prompt.
  const inputText=JSON.stringify({claim,evidence:evidence.map(e=>({
    id:e.id,side:e.side,claimedRoot:e.claimedRoot,text:e.text
  }))});
  if(inputText.length>2000)
    return report('PREFLIGHT_DENIED',{reason:'INPUT_BYTES_TOO_LARGE'});
  const forRoots=new Set(evidence.filter(e=>e.side==='FOR').map(e=>e.claimedRoot));
  const againstRoots=new Set(evidence.filter(e=>e.side==='AGAINST').map(e=>e.claimedRoot));
  return Object.freeze({
    status:'BOUNDED_FICTIONAL_INPUT_ONLY',
    inputText,forRoots:forRoots.size,againstRoots:againstRoots.size,
    reports:evidence.length,claimedRoots:new Set([...forRoots,...againstRoots]).size,
    // NEVER count claimed roots as independently VERIFIED corroboration.
    verifiedRoots:0,verifiedFacts:0
  });
}

export const boundedClaimCandidatePort=Object.freeze({
  kind:'OFFLINE_BOUNDED_TEMPLATE_PORT',
  async generate({request,signal}={}){
    if(signal?.aborted)throw new Error('CANCELLED');
    if(!EXACT(request,['receiptId','attemptId','tone','revision',
      'forRoots','againstRoots','reports','claimedRoots'])||
       !TONES.has(request.tone)||
       !Number.isSafeInteger(request.receiptId)||request.receiptId<1||
       !Number.isSafeInteger(request.attemptId)||request.attemptId<1||
       !Number.isSafeInteger(request.revision)||request.revision<1||
       ![request.forRoots,request.againstRoots,request.reports,
         request.claimedRoots].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=5))
      throw new TypeError('BAD_SYNTHETIC_CANDIDATE_INPUT');
    const next=request.forRoots&&request.againstRoots?
      'Both sides made claims. Which original records can we independently check?':
      request.reports?
      'One-sided or incomplete claims are not established facts. What evidence challenges them?':
      'No evidence was supplied. What specific original record could test this claim?';
    return Object.freeze({
      kind:'OFFLINE_BOUNDED_TEMPLATE_CANDIDATE',
      receiptId:request.receiptId,attemptId:request.attemptId,
      text:PREVIEW[request.tone]+'\nClaimed roots FOR: '+request.forRoots+
        '; AGAINST: '+request.againstRoots+'; submitted exhibits: '+request.reports+
        '. None is independently verified. '+next
    });
  }
});

/** Races untrusted injected async test ports against cancellation and timeout. */
async function boundedCall(callback,signal,timeoutMs){
  if(signal.aborted)throw new Error('OFFLINE_ABORTED');
  let timer,abortListener;
  const aborted=new Promise((_,reject)=>{
    abortListener=()=>reject(new Error('OFFLINE_ABORTED'));
    signal.addEventListener('abort',abortListener,{once:true});
    if(signal.aborted)abortListener();
  });
  const expired=new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(new Error('OFFLINE_TIMEOUT')),timeoutMs);
  });
  try{
    return await Promise.race([
      Promise.resolve().then(()=>{
        if(signal.aborted)throw new Error('OFFLINE_ABORTED');
        return callback();
      }),aborted,expired
    ]);
  }finally{
    clearTimeout(timer);
    signal.removeEventListener('abort',abortListener);
  }
}

export class BoundedClaimDialogue {
  #claim=null;
  #evidence=[];
  #tone='SUNDAY';
  #halted=false;
  #revision=0;
  #nextEvidence=0;
  #attempt=0;
  #epoch=0;
  #inflight=null;
  #port;
  #signer;
  #inputTrust;
  #outputTrust;
  #timeoutMs;

  constructor({port=boundedClaimCandidatePort,signer,inputTrust,outputTrust,
    timeoutMs=300}={}){
    if(!port||typeof port.generate!=='function'||!signer||
       typeof signer.signInput!=='function'||typeof signer.signOutput!=='function'||
       !inputTrust||!outputTrust||!Number.isInteger(timeoutMs)||
       timeoutMs<1||timeoutMs>2000)
      throw new TypeError('Two injected signing callbacks, trust roots and bounded port required');
    this.#port=port;this.#signer=signer;
    this.#inputTrust=inputTrust;this.#outputTrust=outputTrust;
    this.#timeoutMs=timeoutMs;
  }

  get snapshot(){
    return report('SESSION_METADATA',{
      hasClaim:this.#claim!==null,evidenceCount:this.#evidence.length,
      revision:this.#revision,tone:this.#tone,halted:this.#halted,
      // Never serialize raw claim, exhibits, candidate or transcript.
      claimText:null,evidenceText:null
    });
  }

  #mutate(){
    this.#revision++;
    this.#epoch++;
    if(this.#inflight){
      this.#inflight.controller.abort();
      this.#inflight=null;
    }
  }

  dispatch(event){
    if(!event||typeof event.type!=='string')
      return report('INVALID_EVENT');
    const keys={
      SET_CLAIM:['type','text'],
      ADD_EVIDENCE:['type','text','side','claimedRoot'],
      REMOVE_EVIDENCE:['type','id'],
      TONE:['type','tone'],
      FORGET:['type'],
      HALT_ALL:['type']
    }[event.type];
    if(!keys||!EXACT(event,keys))return report('INVALID_OR_FORGED_EVENT');
    if(this.#halted)return report('HALTED_NO_RESTART');
    if(event.type==='HALT_ALL'){
      this.#halted=true;this.#claim=null;this.#evidence=[];this.#mutate();
      return report('HALTED_CLEARED');
    }
    if(event.type==='FORGET'){
      this.#claim=null;this.#evidence=[];this.#mutate();
      return report('FORGOT_ALL_FICTIONAL_TEXT');
    }
    if(event.type==='TONE'){
      if(!TONES.has(event.tone))return report('INVALID_OR_HIGH_TONE');
      if(this.#tone===event.tone)return report('TONE_UNCHANGED');
      this.#tone=event.tone;this.#mutate();
      return report('LOW_TONE_SELECTED');
    }
    if(event.type==='SET_CLAIM'){
      if(!textCheck(event.text,240))return report('PREFLIGHT_DENIED');
      if(this.#claim===event.text)return report('CLAIM_UNCHANGED');
      this.#claim=event.text;this.#evidence=[];this.#mutate();
      return report('FICTIONAL_CLAIM_ACCEPTED_UNVERIFIED');
    }
    if(this.#claim===null)return report('SET_FICTIONAL_CLAIM_FIRST');
    if(event.type==='ADD_EVIDENCE'){
      if(!textCheck(event.text,220)||!SIDES.has(event.side)||
         typeof event.claimedRoot!=='string'||!ROOT.test(event.claimedRoot)||
         this.#evidence.length>=5)return report('PREFLIGHT_DENIED');
      const id='e'+(++this.#nextEvidence);
      this.#evidence=[...this.#evidence,Object.freeze({
        id,text:event.text,side:event.side,claimedRoot:event.claimedRoot
      })];
      this.#mutate();
      return report('UNVERIFIED_EVIDENCE_ACCEPTED',{exhibitId:id});
    }
    if(typeof event.id!=='string')return report('UNKNOWN_EXHIBIT');
    if(!this.#evidence.some(e=>e.id===event.id))
      return report('UNKNOWN_EXHIBIT');
    this.#evidence=this.#evidence.filter(e=>e.id!==event.id);
    this.#mutate();
    return report('UNVERIFIED_EVIDENCE_WITHDRAWN');
  }

  advance(){
    if(this.#halted)return Promise.resolve(report('HALTED_NO_RESTART'));
    if(this.#inflight)return this.#inflight.promise;
    if(this.#claim===null)return Promise.resolve(report('SET_FICTIONAL_CLAIM_FIRST'));
    const preflight=screenFictionalClaim({claim:this.#claim,evidence:this.#evidence});
    if(preflight.status!=='BOUNDED_FICTIONAL_INPUT_ONLY')
      return Promise.resolve(report('PREFLIGHT_DENIED',{reason:preflight.reason}));
    const revision=this.#revision,tone=this.#tone,epoch=this.#epoch;
    const receiptId=++this.#attempt;
    const controller=new AbortController();
    const current=()=>!controller.signal.aborted&&this.#epoch===epoch&&
      !this.#halted&&this.#revision===revision;
    const budget=fn=>boundedCall(fn,controller.signal,this.#timeoutMs);
    const candidateRequest=Object.freeze({
      receiptId,attemptId:receiptId,revision,tone,
      forRoots:preflight.forRoots,againstRoots:preflight.againstRoots,
      reports:preflight.reports,claimedRoots:preflight.claimedRoots
    });

    const job=(async()=>{
      try{
        const initial=newOfflineGuardChallenge({
          receiptId,attemptId:receiptId,tone,inputText:preflight.inputText,
          outputText:'PENDING_SYNTHETIC_CANDIDATE'
        });
        const preSign=await budget(()=>this.#signer.signInput({
          challenge:initial,signal:controller.signal,preGeneration:true
        }));
        if(!current())return report('STALE_REVIEW_DISCARDED');
        const preCheck=examineOfflineInputAttestation({
          challenge:initial,inputAttestation:preSign,inputTrust:this.#inputTrust,
          currentInputText:preflight.inputText
        });
        if(preCheck.status!=='OFFLINE_INPUT_ATTESTATION_VERIFIED')
          return report('INPUT_ATTESTATION_DENIED',{reason:preCheck.reason});
        const candidate=await budget(()=>this.#port.generate({
          request:candidateRequest,signal:controller.signal
        }));
        if(!current())return report('STALE_REVIEW_DISCARDED');
        if(!EXACT(candidate,['kind','receiptId','attemptId','text'])||
           candidate.kind!=='OFFLINE_BOUNDED_TEMPLATE_CANDIDATE'||
           candidate.receiptId!==receiptId||candidate.attemptId!==receiptId||
           typeof candidate.text!=='string'||!candidate.text.trim()||
           candidate.text.length>2000){
          this.dispatch({type:'HALT_ALL'});
          return report('INVALID_CANDIDATE_HALTED');
        }
        const finalChallenge=newOfflineGuardChallenge({
          receiptId,attemptId:receiptId,tone,
          inputText:preflight.inputText,outputText:candidate.text
        });
        const inputAttestation=await budget(()=>this.#signer.signInput({
          challenge:finalChallenge,signal:controller.signal,preGeneration:false
        }));
        if(!current())return report('STALE_REVIEW_DISCARDED');
        const outputAttestation=await budget(()=>this.#signer.signOutput({
          challenge:finalChallenge,signal:controller.signal
        }));
        if(!current())return report('STALE_REVIEW_DISCARDED');
        const checked=examineOfflineGuardPair({
          challenge:finalChallenge,inputAttestation,outputAttestation,
          inputTrust:this.#inputTrust,outputTrust:this.#outputTrust,
          currentInputText:preflight.inputText,currentOutputText:candidate.text
        });
        if(checked.status!=='OFFLINE_ATTESTATIONS_VERIFIED'){
          this.dispatch({type:'HALT_ALL'});
          return report('FINAL_ATTESTATION_DENIED_HALTED',{reason:checked.reason});
        }
        return report('OFFLINE_SIGNED_CANDIDATE_PREVIEW',{
          previewText:candidate.text,
          unverifiedClaimedRoots:preflight.claimedRoots,
          verifiedFacts:0,verifiedSources:0,revision,
          preGenerationInputSigned:true,
          postCandidatePairSigned:true
        });
      }catch(e){
        if(!current())return report('STALE_REVIEW_DISCARDED');
        if(e?.message==='OFFLINE_TIMEOUT')
          return report('OFFLINE_STAGE_TIMED_OUT_NO_PREVIEW');
        this.dispatch({type:'HALT_ALL'});
        return report('OFFLINE_STAGE_EXCEPTION_HALTED');
      }
    })();
    const token={controller,promise:null};
    token.promise=job.finally(()=>{
      if(this.#inflight===token)this.#inflight=null;
    });
    this.#inflight=token;
    return token.promise;
  }
}
