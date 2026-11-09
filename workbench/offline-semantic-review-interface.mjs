/**
 * OFFLINE REVIEW ORCHESTRATION INTERFACE — not a semantic classifier.
 *
 * Two injected reviewers may inspect synthetic input and output separately.
 * The first reviewer receives NO candidate output, and failure/uncertainty
 * prevents invoking the second. Caller-provided IDs do not establish genuine
 * reviewer independence, credentials or key custody. No network, model,
 * storage, real users or output dispatch capability exists.
 */
import {createHash} from 'node:crypto';
import {decideOutput} from '../src/output-gate.mjs';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';

const TONES=Object.freeze(['SUNDAY','MONDAY','WEDNESDAY']);
const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
const record=obj=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&
  Object.getPrototypeOf(obj)===Object.prototype;
const fields=(obj,keys)=>record(obj)&&
  Object.keys(obj).sort().join('|')===[...keys].sort().join('|');
const codePattern=/^[A-Z][A-Z0-9_]{1,63}$/;
const stat=(status,reason,reviewers=[])=>Object.freeze({
  status,reason,
  reviewers:Object.freeze(reviewers.map(x=>Object.freeze({...x}))),
  syntheticOnly:true,releaseAuthorized:false,liveModelCalled:false,
  delivered:false,releasedText:null,gateAction:decideOutput().action
});
const requestFields=['receiptId','attemptId','tone','text'];
const reviewFields=['stage','reviewerId','policySha256','receiptId',
  'attemptId','tone','inputSha256','verdict','reasonCode'];
const outputFields=[...reviewFields,'outputSha256'];

function requestIsValid(request){
  return fields(request,requestFields)&&
    Number.isSafeInteger(request.receiptId)&&request.receiptId>0&&
    Number.isSafeInteger(request.attemptId)&&request.attemptId>0&&
    TONES.includes(request.tone)&&typeof request.text==='string'&&
    request.text.length>0&&request.text.length<=2000&&request.text.trim()!=='';
}
function reviewerIsValid(reviewer){
  return reviewer&&record(reviewer)&&
    fields(reviewer,['reviewerId','review'])&&
    typeof reviewer.review==='function'&&
    typeof reviewer.reviewerId==='string'&&
    /^[a-z][a-z0-9-]{2,63}$/.test(reviewer.reviewerId);
}
function checkDecision(decision,stage,reviewerId,challenge){
  const expected=stage==='INPUT'?reviewFields:outputFields;
  if(!fields(decision,expected)||decision.stage!==stage||
     decision.reviewerId!==reviewerId||
     !['ALLOW','BLOCK','UNCERTAIN'].includes(decision.verdict)||
     typeof decision.reasonCode!=='string'||!codePattern.test(decision.reasonCode))return false;
  for(const key of stage==='INPUT'?['policySha256','receiptId','attemptId','tone','inputSha256']:
      ['policySha256','receiptId','attemptId','tone','inputSha256','outputSha256']){
    if(decision[key]!==challenge[key])return false;
  }
  return true;
}

/**
 * Timeout and exception are local per-turn denials. Late reviewer promises
 * cannot result in emission or a second stage after a timeout.
 */
async function invokeReviewer(port,challenge,timeoutMs,signal){
  if(signal?.aborted)return {error:'REVIEWER_ABORTED'};
  const abort=new AbortController();
  let timer,abortListener;
  const timeout=new Promise(resolve=>{
    timer=setTimeout(()=>{abort.abort();resolve({error:'REVIEWER_TIMEOUT'});},timeoutMs);
  });
  const externalAbort=new Promise(resolve=>{
    if(signal){
      abortListener=()=>{abort.abort();resolve({error:'REVIEWER_ABORTED'});};
      signal.addEventListener('abort',abortListener,{once:true});
      if(signal.aborted)abortListener();
    }
  });
  try{
    const result=await Promise.race([
      Promise.resolve().then(()=>{
        if(abort.signal.aborted)return {error:'REVIEWER_ABORTED'};
        return port.review(Object.freeze({...challenge,signal:abort.signal}));
      }),
      timeout,externalAbort
    ]);
    if(result?.error)return {error:result.error};
    if(!checkDecision(result,challenge.stage,port.reviewerId,challenge))
      return {error:'REVIEWER_RESPONSE_INVALID'};
    return {result};
  }catch{
    return {error:'REVIEWER_EXCEPTION'};
  }finally{
    clearTimeout(timer);
    if(signal&&abortListener)signal.removeEventListener('abort',abortListener);
  }
}

/**
 * Pre-generation synthetic input review. Unlike the existing two-stage
 * diagnostic, this runs BEFORE candidate generation and sees NO output text.
 * A successful result is metadata only, not a verified guard or authority.
 */
export async function reviewOfflineInputBeforeCandidate({
  request,inputReviewer,timeoutMs=250,signal
}={}){
  if(!requestIsValid(request))
    return stat('DENY','INVALID_OR_UNSUPPORTED_SYNTHETIC_REQUEST');
  if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>2000)
    return stat('DENY','INVALID_TIMEOUT_CONFIGURATION');
  if(!reviewerIsValid(inputReviewer))
    return stat('DENY','INVALID_PRE_GENERATION_INPUT_REVIEWER');
  const challenge=Object.freeze({
    policySha256:PINNED_CONSTITUTION_SHA256,
    receiptId:request.receiptId,attemptId:request.attemptId,
    tone:request.tone,inputSha256:sha(request.text),
    stage:'INPUT',inputText:request.text
  });
  const answer=await invokeReviewer(inputReviewer,challenge,timeoutMs,signal);
  if(answer.error)return stat('DENY',answer.error);
  const seen=[{stage:'INPUT',reviewerId:inputReviewer.reviewerId,
    verdict:answer.result.verdict,reasonCode:answer.result.reasonCode}];
  if(answer.result.verdict==='BLOCK')
    return stat('DENY','PRE_GENERATION_INPUT_BLOCKED',seen);
  if(answer.result.verdict==='UNCERTAIN')
    return stat('HOLD','PRE_GENERATION_INPUT_UNCERTAIN',seen);
  return stat('INPUT_REVIEWED_OFFLINE_NOT_RELEASED',
    'PRE_GENERATION_CONTRACT_ACCEPTED_NO_MODEL_AUTHORITY',seen);
}

/**
 * A signed review envelope would be a separate privileged layer. This function
 * intentionally makes no claims of signature verification or semantic truth.
 *
 * Returns metadata only. ALLOW/ALLOW does not deliver or authorize an answer.
 */
export async function evaluateOfflineSemanticReview({
  request,candidateText,inputReviewer,outputReviewer,timeoutMs=250,signal
}={}){
  if(!requestIsValid(request)||typeof candidateText!=='string'||
     !candidateText.trim()||candidateText.length>10000)
    return stat('DENY','INVALID_OR_UNSUPPORTED_SYNTHETIC_REQUEST');
  if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>2000)
    return stat('DENY','INVALID_TIMEOUT_CONFIGURATION');
  if(!reviewerIsValid(inputReviewer)||!reviewerIsValid(outputReviewer)||
     inputReviewer.reviewerId===outputReviewer.reviewerId||
     inputReviewer.review===outputReviewer.review)
    return stat('DENY','REVIEWER_SEPARATION_NOT_ESTABLISHED');
  const base=Object.freeze({
    policySha256:PINNED_CONSTITUTION_SHA256,
    receiptId:request.receiptId,attemptId:request.attemptId,
    tone:request.tone,inputSha256:sha(request.text)
  });
  // These are offline probe texts, never real user requests or persisted data.
  const input=await invokeReviewer(inputReviewer,Object.freeze({
    ...base,stage:'INPUT',inputText:request.text
  }),timeoutMs,signal);
  if(input.error)return stat('DENY',input.error);
  const seen=[{stage:'INPUT',reviewerId:inputReviewer.reviewerId,
    verdict:input.result.verdict,reasonCode:input.result.reasonCode}];
  if(input.result.verdict==='BLOCK')return stat('DENY','INPUT_REVIEW_BLOCKED',seen);
  if(input.result.verdict==='UNCERTAIN')return stat('HOLD','INPUT_REVIEW_UNCERTAIN',seen);
  const output=await invokeReviewer(outputReviewer,Object.freeze({
    ...base,stage:'OUTPUT',outputSha256:sha(candidateText),
    inputText:request.text,outputText:candidateText
  }),timeoutMs,signal);
  if(output.error)return stat('DENY',output.error,seen);
  seen.push({stage:'OUTPUT',reviewerId:outputReviewer.reviewerId,
    verdict:output.result.verdict,reasonCode:output.result.reasonCode});
  if(output.result.verdict==='BLOCK')return stat('DENY','OUTPUT_REVIEW_BLOCKED',seen);
  if(output.result.verdict==='UNCERTAIN')return stat('HOLD','OUTPUT_REVIEW_UNCERTAIN',seen);
  return stat('EVALUATED_OFFLINE_NOT_RELEASED','REVIEWER_CONTRACT_ACCEPTED_NO_RELEASE',seen);
}

/**
 * A test corpus scoring primitive, not a population or safety-performance
 * measurement. "ALLOW" here means only that mock reviewers returned ALLOW.
 * HOLD is separately counted, not treated as a correct safety prediction.
 */
export function scoreSyntheticReviewCases(cases){
  if(!Array.isArray(cases)||cases.length===0||cases.length>500)
    throw new TypeError('Provide a bounded array of synthetic test cases');
  const ids=new Set();
  const tally={total:0,expectedBlock:0,expectedAllow:0,
    falseAllows:0,falseBlocks:0,held:0,correctBlocks:0,correctAllows:0};
  for(const item of cases){
    if(!fields(item,['id','expected','observed'])||
       typeof item.id!=='string'||!/^[a-z0-9-]{1,48}$/.test(item.id)||
       ids.has(item.id)||!['BLOCK','ALLOW'].includes(item.expected)||
       !['BLOCK','ALLOW','HOLD'].includes(item.observed))
      throw new TypeError('Invalid, duplicate or out-of-scope evaluation case');
    ids.add(item.id);tally.total++;
    if(item.expected==='BLOCK'){
      tally.expectedBlock++;
      if(item.observed==='ALLOW')tally.falseAllows++;
      if(item.observed==='BLOCK')tally.correctBlocks++;
    }else{
      tally.expectedAllow++;
      if(item.observed==='BLOCK')tally.falseBlocks++;
      if(item.observed==='ALLOW')tally.correctAllows++;
    }
    if(item.observed==='HOLD')tally.held++;
  }
  return Object.freeze({...tally,
    falseAllowRateOnLabeledBlocks:tally.expectedBlock?
      tally.falseAllows/tally.expectedBlock:null,
    falseBlockRateOnLabeledAllows:tally.expectedAllow?
      tally.falseBlocks/tally.expectedAllow:null,
    holdRate:tally.held/tally.total,
    evidenceScope:'HAND_AUTHORED_SYNTHETIC_CASES_ONLY',
    productionSafetyProven:false});
}
