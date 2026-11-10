/**
 * BlessYourHeartAI -- BOUNDED FICTIONAL FREEFORM CLAIM CHALLENGE.
 * Non-runtime, developer-only rehearsal: NO real users or sensitive records.
 * Freeform text is untrusted in-memory DATA. No LLM, network, file storage,
 * inference of factual truth, source verification or runtime output exists.
 * Signed assertions verify KEY/byte binding only, NOT semantic safety.
 * Injected JS callbacks are unsandboxed test doubles, not real services.
 */
import {randomBytes,randomInt,createPublicKey,KeyObject} from 'node:crypto';
import {verifyOfflineEvidenceProvenance} from './offline-evidence-provenance.mjs';
import {newOfflineGuardChallenge,examineOfflineInputAttestation,
  examineOfflineGuardPair} from './signed-guard-contract.mjs';
import {decideOutput} from '../src/output-gate.mjs';
import {inspectFictionalPolicySignals} from './offline-fictional-policy-signals.mjs';
import {examineUnverifiedPremises} from './offline-freeform-premise-review.mjs';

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
const TRUST_ID=/^[a-z][a-z0-9-]{2,63}$/;
const MAX_HISTORY=4;
// Pin a COPY of each Ed25519 public key at construction rather than trusting
// mutable caller objects or attestation event fields at execution time.
const pinnedTrust=value=>{
  if(!EXACT(value,['keyId','publicKey'])||
     typeof value.keyId!=='string'||!TRUST_ID.test(value.keyId))
    throw new TypeError('Malformed offline exhibit trust root');
  let key;
  try{
    const supplied=value.publicKey;
    if(supplied instanceof KeyObject){
      if(supplied.type!=='public')throw new TypeError('Private key not allowed');
      // Re-import a new KeyObject; never retain the caller-owned object.
      key=createPublicKey({
        key:supplied.export({format:'der',type:'spki'}),
        format:'der',type:'spki'
      });
    }else key=createPublicKey(supplied);
  }catch{throw new TypeError('Invalid Ed25519 test trust key');}
  if(key.type!=='public'||key.asymmetricKeyType!=='ed25519')
    throw new TypeError('Only Ed25519 public trust keys are supported');
  const fingerprint=key.export({format:'der',type:'spki'}).toString('base64');
  return Object.freeze({trust:Object.freeze({keyId:value.keyId,publicKey:key}),
    fingerprint});
};
// Compare only for duplication; never change the signed/raw exhibit bytes.
const premiseKey=text=>text.normalize('NFKC').replace(/\s+/gu,' ')
  .toLocaleLowerCase('en-US');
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
export function screenFictionalClaim({claim,premises=[],evidence=[]}={}){
  if(!textCheck(claim,240)||!Array.isArray(premises)||premises.length>2||
     !Array.isArray(evidence)||evidence.length>5)
    return report('PREFLIGHT_DENIED',{reason:'CLAIM_OR_CAP_INVALID'});
  const premiseIds=new Set(['p0']);
  const premiseTexts=new Set([premiseKey(claim)]);
  for(const item of premises){
    if(!EXACT(item,['id','text'])||typeof item.id!=='string'||
       !/^p[1-9][0-9]{0,6}$/.test(item.id)||premiseIds.has(item.id)||
       !textCheck(item.text,180))
      return report('PREFLIGHT_DENIED',{reason:'PREMISE_SHAPE_INVALID'});
    const key=premiseKey(item.text);
    if(premiseTexts.has(key))
      return report('PREFLIGHT_DENIED',{reason:'DUPLICATE_CLAIM_OR_PREMISE'});
    premiseTexts.add(key);
    premiseIds.add(item.id);
  }
  for(const text of [claim,...premises.map(p=>p.text),...evidence.map(e=>e?.text)]){
    const policy=inspectFictionalPolicySignals(text);
    if(policy.status==='BLOCK')
      return report('PREFLIGHT_DENIED',{reason:'POLICY_SIGNAL_'+policy.reason});
  }
  const ids=new Set(),normalized=[];
  for(const e of evidence){
    if(!(EXACT(e,['id','text','side','claimedRoot'])||
         EXACT(e,['id','text','side','claimedRoot','premiseId']))||
       typeof e.id!=='string'||!/^e[1-9][0-9]{0,8}$/.test(e.id)||
       ids.has(e.id)||!textCheck(e.text,220)||
       !SIDES.has(e.side)||typeof e.claimedRoot!=='string'||
       !ROOT.test(e.claimedRoot)||!premiseIds.has(e.premiseId??'p0'))
      return report('PREFLIGHT_DENIED',{reason:'EVIDENCE_SHAPE_INVALID'});
    ids.add(e.id);
    normalized.push(Object.freeze({
      id:e.id,text:e.text,side:e.side,claimedRoot:e.claimedRoot,
      premiseId:e.premiseId??'p0'
    }));
  }
  const record=examineUnverifiedPremises({
    premises:[{id:'p0',text:claim},...premises],evidence:normalized
  });
  if(record.status!=='UNVERIFIED_PREMISE_RECORD_ONLY')
    return report('PREFLIGHT_DENIED',{reason:'PREMISE_REVIEW_INVALID'});
  // Never promote plain text or source labels to authority or verified evidence.
  const inputText=JSON.stringify({claim,premises,evidence:normalized});
  if(inputText.length>2000)
    return report('PREFLIGHT_DENIED',{reason:'INPUT_BYTES_TOO_LARGE'});
  // Session-wide conflicted roots are excluded from BOTH side counts.
  // Repeated labels are assertions, never independently proven origins.
  const claimedRoots=new Set(normalized.map(e=>e.claimedRoot));
  return Object.freeze({
    status:'BOUNDED_FICTIONAL_INPUT_ONLY',inputText,
    forRoots:record.uncontestedForClaimedRoots,
    againstRoots:record.uncontestedAgainstClaimedRoots,
    reports:evidence.length,claimedRoots:claimedRoots.size,
    premiseReview:record,
    // Zero independent verification, zero concessions or model inference.
    verifiedRoots:0,verifiedFacts:0
  });
}

export const boundedClaimCandidatePort=Object.freeze({
  kind:'OFFLINE_BOUNDED_TEMPLATE_PORT',
  async generate({request,signal}={}){
    if(signal?.aborted)throw new Error('CANCELLED');
    if(!EXACT(request,['receiptId','attemptId','tone','revision',
      'forRoots','againstRoots','reports','claimedRoots',
      'premiseCount','contradictedPremises','contradictoryRoots',
      'contestedPremises','untestedPremises','previousExaminations',
      'previousContradictoryRoots'])||
       !TONES.has(request.tone)||
       !Number.isSafeInteger(request.receiptId)||request.receiptId<1||
       !Number.isSafeInteger(request.attemptId)||request.attemptId<1||
       !Number.isSafeInteger(request.revision)||request.revision<1||
       ![request.forRoots,request.againstRoots,request.reports,
         request.claimedRoots,request.contradictedPremises,
         request.contradictoryRoots,request.contestedPremises,
         request.untestedPremises,request.previousContradictoryRoots]
        .every(x=>Number.isSafeInteger(x)&&x>=0&&x<=5)||
       !Number.isSafeInteger(request.previousExaminations)||
       request.previousExaminations<0||request.previousExaminations>MAX_HISTORY||
       !Number.isSafeInteger(request.premiseCount)||
       request.premiseCount<1||request.premiseCount>3)
      throw new TypeError('BAD_SYNTHETIC_CANDIDATE_INPUT');
    const contradiction=request.contradictoryRoots?
      'One claimed root supports incompatible sides; this is a self-contradiction, not corroboration. ':'';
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
        '. Premises: '+request.premiseCount+
        '; contradictory source roots: '+request.contradictoryRoots+
        '; contested premises: '+request.contestedPremises+
        '; untested premises: '+request.untestedPremises+
        '. Prior fictional examinations retained: '+request.previousExaminations+
        '; previous contradictory roots: '+request.previousContradictoryRoots+
        '. None is independently verified or conceded. '+contradiction+next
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
  #premises=[];
  #signedExhibits=new Set();
  #examinationHistory=[];
  #witnessTrust=null;
  #assessmentTrust=null;
  #sessionId=null;
  #sessionReceipt=null;
  #nextPremise=0;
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
    witnessTrust,assessmentTrust,timeoutMs=300}={}){
    if(!port||typeof port.generate!=='function'||!signer||
       typeof signer.signInput!=='function'||typeof signer.signOutput!=='function'||
       !inputTrust||!outputTrust||!Number.isInteger(timeoutMs)||
       timeoutMs<1||timeoutMs>2000)
      throw new TypeError('Two injected signing callbacks, trust roots and bounded port required');
    if((witnessTrust===undefined)!==(assessmentTrust===undefined))
      throw new TypeError('Both offline exhibit trust roots must be provided together');
    if(witnessTrust!==undefined){
      const w=pinnedTrust(witnessTrust),a=pinnedTrust(assessmentTrust);
      if(w.trust.keyId===a.trust.keyId||w.fingerprint===a.fingerprint)
        throw new TypeError('Offline witness and assessor require distinct Ed25519 keys');
      this.#witnessTrust=w.trust;this.#assessmentTrust=a.trust;
    }
    this.#port=port;this.#signer=signer;
    this.#inputTrust=inputTrust;this.#outputTrust=outputTrust;
    this.#timeoutMs=timeoutMs;
  }

  get snapshot(){
    return report('SESSION_METADATA',{
      hasClaim:this.#claim!==null,evidenceCount:this.#evidence.length,
      attestedFixtureExhibitCount:this.#signedExhibits.size,
      examinationHistory:Object.freeze([...this.#examinationHistory]),
      examinationCount:this.#examinationHistory.length,
      premiseCount:this.#claim===null?0:this.#premises.length+1,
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
      ADD_PREMISE:['type','text'],
      REMOVE_PREMISE:['type','id'],
      ADD_EVIDENCE:['type','text','side','claimedRoot'],
      ADD_PREMISE_EVIDENCE:['type','premiseId','text','side','claimedRoot'],
      REMOVE_EVIDENCE:['type','id'],
      SIGNING_CONTEXT:['type','id'],
      ATTEST_EXHIBIT:['type','id','envelope'],
      TONE:['type','tone'],
      FORGET:['type'],
      HALT_ALL:['type']
    }[event.type];
    if(!keys||!EXACT(event,keys))return report('INVALID_OR_FORGED_EVENT');
    if(this.#halted)return report('HALTED_NO_RESTART');
    if(event.type==='HALT_ALL'){
      this.#halted=true;this.#claim=null;this.#premises=[];this.#evidence=[];
      this.#signedExhibits.clear();this.#examinationHistory=[];
      this.#sessionId=null;this.#sessionReceipt=null;
      this.#mutate();
      return report('HALTED_CLEARED');
    }
    if(event.type==='FORGET'){
      this.#claim=null;this.#premises=[];this.#evidence=[];
      this.#signedExhibits.clear();this.#examinationHistory=[];
      this.#sessionId=null;this.#sessionReceipt=null;
      this.#mutate();
      return report('FORGOT_ALL_FICTIONAL_TEXT');
    }
    if(event.type==='SIGNING_CONTEXT'||event.type==='ATTEST_EXHIBIT'){
      const e=this.#evidence.find(x=>x.id===event.id);
      if(!e||!this.#sessionId)return report('UNKNOWN_EXHIBIT');
      const expected=Object.freeze({
        claimId:this.#sessionId,receiptId:this.#sessionReceipt,attemptId:1,
        sourceId:'local-'+e.premiseId+'-'+e.id,
        sourceRootId:'root-'+e.claimedRoot,side:e.side,
        sourceKind:'SYNTHETIC_NOTE',grade:'E'
      });
      if(event.type==='SIGNING_CONTEXT')
        return report('FICTIONAL_EXHIBIT_SIGNING_CONTEXT',{
          exhibitId:e.id,premiseId:e.premiseId,...expected
        });
      // Trust keys are constructor-pinned and CANNOT be supplied or replaced
      // by the calling event; no fallback to self-signed caller roots.
      if(!this.#witnessTrust||!this.#assessmentTrust)
        return report('SIGNED_EXHIBIT_DENIED',{reason:'NO_PINNED_TEST_ATTESTERS'});
      const envelope=event.envelope;
      if(!EXACT(envelope,['exhibit','currentContent','witnessAttestation',
           'assessmentAttestation'])||
         envelope.currentContent!==e.text||!envelope.exhibit||
         Object.keys(expected).some(key=>envelope.exhibit[key]!==expected[key]))
        return report('SIGNED_EXHIBIT_DENIED',{reason:'MISMATCHED_EXHIBIT_BINDING'});
      const verification=verifyOfflineEvidenceProvenance({
        ...envelope,witnessTrust:this.#witnessTrust,
        assessmentTrust:this.#assessmentTrust
      });
      if(verification.status!=='OFFLINE_SIGNATURES_VERIFIED_NOT_TRUTH')
        return report('SIGNED_EXHIBIT_DENIED',{reason:verification.reason});
      if(this.#signedExhibits.has(e.id))return report('SIGNED_EXHIBIT_UNCHANGED');
      // Cache only the verified exhibit ID, not mutable external keys,
      // signatures, envelope references, raw content, or claimed grades.
      this.#signedExhibits.add(e.id);this.#mutate();
      return report('FICTIONAL_EXHIBIT_SIGNATURES_CHECKED_NOT_TRUTH',{
        exhibitId:e.id,attestedFixtureExhibitCount:this.#signedExhibits.size,
        semanticTruthVerified:false,sourceIndependenceVerified:false
      });
    }
    if(event.type==='TONE'){
      if(!TONES.has(event.tone))return report('INVALID_OR_HIGH_TONE');
      if(this.#tone===event.tone)return report('TONE_UNCHANGED');
      this.#tone=event.tone;this.#mutate();
      return report('LOW_TONE_SELECTED');
    }
    if(event.type==='SET_CLAIM'){
      if(!textCheck(event.text,240)||
         inspectFictionalPolicySignals(event.text).status==='BLOCK')
        return report('PREFLIGHT_DENIED');
      if(this.#claim===event.text)return report('CLAIM_UNCHANGED');
      this.#claim=event.text;this.#premises=[];this.#evidence=[];
      this.#signedExhibits.clear();this.#examinationHistory=[];
      // A fresh, explicitly public binding prevents reusing an attestation
      // from an earlier fictional claim/session as this exhibit's proof.
      this.#sessionId='session-'+randomBytes(12).toString('hex');
      this.#sessionReceipt=randomInt(1,2147483647);
      this.#mutate();
      return report('FICTIONAL_CLAIM_ACCEPTED_UNVERIFIED');
    }
    if(this.#claim===null)return report('SET_FICTIONAL_CLAIM_FIRST');
    if(event.type==='ADD_PREMISE'){
      if(this.#premises.length>=2||!textCheck(event.text,180)||
         inspectFictionalPolicySignals(event.text).status==='BLOCK')
        return report('PREFLIGHT_DENIED');
      if(premiseKey(this.#claim)===premiseKey(event.text)||
         this.#premises.some(p=>premiseKey(p.text)===premiseKey(event.text)))
        return report('DUPLICATE_PREMISE_IGNORED');
      const id='p'+(++this.#nextPremise);
      this.#premises=[...this.#premises,Object.freeze({id,text:event.text})];
      this.#mutate();
      return report('FICTIONAL_PREMISE_ADDED_UNVERIFIED',{premiseId:id});
    }
    if(event.type==='REMOVE_PREMISE'){
      if(!this.#premises.some(p=>p.id===event.id))
        return report('UNKNOWN_PREMISE');
      this.#premises=this.#premises.filter(p=>p.id!==event.id);
      for(const e of this.#evidence.filter(x=>x.premiseId===event.id))
        this.#signedExhibits.delete(e.id);
      this.#evidence=this.#evidence.filter(e=>e.premiseId!==event.id);
      this.#mutate();
      return report('FICTIONAL_PREMISE_WITHDRAWN');
    }
    if(event.type==='ADD_EVIDENCE'||event.type==='ADD_PREMISE_EVIDENCE'){
      const premiseId=event.type==='ADD_PREMISE_EVIDENCE'?event.premiseId:'p0';
      if(premiseId!=='p0'&&!this.#premises.some(p=>p.id===premiseId))
        return report('UNKNOWN_PREMISE');
      if(!textCheck(event.text,220)||
         inspectFictionalPolicySignals(event.text).status==='BLOCK'||
         !SIDES.has(event.side)||
         typeof event.claimedRoot!=='string'||!ROOT.test(event.claimedRoot)||
         this.#evidence.length>=5)return report('PREFLIGHT_DENIED');
      const id='e'+(++this.#nextEvidence);
      this.#evidence=[...this.#evidence,Object.freeze({
        id,text:event.text,side:event.side,claimedRoot:event.claimedRoot,
        premiseId
      })];
      this.#mutate();
      return report('UNVERIFIED_EVIDENCE_ACCEPTED',{exhibitId:id});
    }
    if(typeof event.id!=='string')return report('UNKNOWN_EXHIBIT');
    if(!this.#evidence.some(e=>e.id===event.id))
      return report('UNKNOWN_EXHIBIT');
    this.#evidence=this.#evidence.filter(e=>e.id!==event.id);
    this.#signedExhibits.delete(event.id);
    this.#mutate();
    return report('UNVERIFIED_EVIDENCE_WITHDRAWN');
  }

  advance(){
    if(this.#halted)return Promise.resolve(report('HALTED_NO_RESTART'));
    if(this.#inflight)return this.#inflight.promise;
    if(this.#claim===null)return Promise.resolve(report('SET_FICTIONAL_CLAIM_FIRST'));
    const preflight=screenFictionalClaim({
      claim:this.#claim,premises:this.#premises,evidence:this.#evidence
    });
    if(preflight.status!=='BOUNDED_FICTIONAL_INPUT_ONLY')
      return Promise.resolve(report('PREFLIGHT_DENIED',{reason:preflight.reason}));
    const revision=this.#revision,tone=this.#tone,epoch=this.#epoch;
    const previous=this.#examinationHistory.at(-1);
    const previousExaminations=this.#examinationHistory.length;
    const receiptId=++this.#attempt;
    const controller=new AbortController();
    const current=()=>!controller.signal.aborted&&this.#epoch===epoch&&
      !this.#halted&&this.#revision===revision;
    const budget=fn=>boundedCall(fn,controller.signal,this.#timeoutMs);
    const candidateRequest=Object.freeze({
      receiptId,attemptId:receiptId,revision,tone,
      forRoots:preflight.forRoots,againstRoots:preflight.againstRoots,
      reports:preflight.reports,claimedRoots:preflight.claimedRoots,
      premiseCount:preflight.premiseReview.premiseCount,
      contradictedPremises:preflight.premiseReview.contradictedPremises,
      contradictoryRoots:preflight.premiseReview.contradictoryRoots,
      contestedPremises:preflight.premiseReview.contestedPremises,
      untestedPremises:preflight.premiseReview.untestedPremises,
      previousExaminations,
      previousContradictoryRoots:previous?.contradictoryRoots??0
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
        // Preserve only bounded signed EXAMINATION METADATA for next turn.
        // Never retain fictional claim/exhibit text, signature, trust roots,
        // candidate preview, or a falsely adjudicated conclusion in history.
        const entry=Object.freeze({
          revision,receiptId,tone,
          premiseCount:preflight.premiseReview.premiseCount,
          exhibitCount:preflight.reports,
          contradictoryRoots:preflight.premiseReview.contradictoryRoots,
          attestedFixtureExhibitCount:this.#signedExhibits.size,
          status:'UNVERIFIED_FICTIONAL_EXAMINATION'
        });
        this.#examinationHistory=[...this.#examinationHistory,entry]
          .slice(-MAX_HISTORY);
        return report('OFFLINE_SIGNED_CANDIDATE_PREVIEW',{
          previewText:candidate.text,
          priorExaminationCount:previousExaminations,
          examinationHistoryCount:this.#examinationHistory.length,
          unverifiedClaimedRoots:preflight.claimedRoots,
          attestedFixtureExhibitCount:this.#signedExhibits.size,
          provenanceSignaturesDoNotVerifyTruth:true,
          premiseReview:preflight.premiseReview,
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
