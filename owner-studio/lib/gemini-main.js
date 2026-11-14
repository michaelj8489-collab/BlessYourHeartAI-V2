/**
 * Preview-only candidate for the MAIN conversational model.
 * The existing Groq INPUT and OUTPUT safeguard calls remain independent.
 * No provider call is made without the existing owner/consent/live gates.
 */
import {setTimeout as sleep} from 'node:timers/promises';
import {rateLimitDetails} from './rate-limit.js';

export const GEMINI_MAIN_MODEL='gemini-3.8-flash';
const ALLOWED_GEMINI_MAIN_MODELS=new Set([GEMINI_MAIN_MODEL,'gemini-4-hydrogen']);

// A deployment may select only explicitly reviewed Gemini MAIN models.
export function selectedGeminiMainModel(){
 const model=process.env.GEMINI_MAIN_MODEL??GEMINI_MAIN_MODEL;
 if(!ALLOWED_GEMINI_MAIN_MODELS.has(model))
  throw unavailable('Gemini MAIN model configuration is invalid',503);
 return model;
}

function unavailable(message,status=502,failureCode='MAIN_RESPONSE_REJECTED'){
 return Object.assign(new Error(message),{status,failureCode});
}

export function selectedMainProvider(){
 const provider=process.env.MAIN_PROVIDER||'groq';
 if(provider!=='groq'&&provider!=='gemini')
  throw unavailable('MAIN provider configuration is invalid',503);
 return provider;
}

export function requireGeminiMainKey(){
 selectedGeminiMainModel(); // validate at CONFIG, before INPUT and MAIN calls
 if(!process.env.GEMINI_API_KEY)
  throw unavailable('Gemini MAIN provider credentials are missing',503);
}

/**
 * Stateless, bounded conversational request. Do not turn on Google-side
 * conversation storage, built-in tools, or a fallback to unscreened output.
 * Compatible with the owner-studio's current reviewed-history envelope.
 */
export async function geminiMain(messages,signal){
 requireGeminiMainKey();
 const model=selectedGeminiMainModel();
 if(!Array.isArray(messages)||messages.length<2||
    messages[0]?.role!=='system'||typeof messages[0].content!=='string'||
    !messages[0].content.trim())throw unavailable('Invalid MAIN messages');
 const turns=messages.slice(1);
 if(turns.at(-1)?.role!=='user'||turns.some(m=>
    !m||!['user','assistant'].includes(m.role)||
    typeof m.content!=='string'||!m.content.trim()))
  throw unavailable('Invalid MAIN conversation turns');
 const body={
  systemInstruction:{parts:[{text:messages[0].content}]},
  contents:turns.map(m=>({role:m.role==='assistant'?'model':'user',
    parts:[{text:m.content}]})),
  generationConfig:{
   // Interactive owner chat: MEDIUM tests reasoning depth while preserving
   // the full ratified Constitution, examples, OUTPUT guard and output ceiling.
   // Keep Vercel turn deadlines and fail-closed release gates unchanged.
   thinkingConfig:{thinkingLevel:'MEDIUM'},
   // Thinking tokens count toward this limit; the existing 7000-character
   // reviewed-delivery bound still applies to the resulting visible text.
   maxOutputTokens:8192
  }
 };
 // No explicit temperature, safetySettings, tools, or search.
 let response;
 // Keep one absolute Gemini deadline across attempts. A quick Google 503 may
 // be transient; make at most ONE additional identical request. No fallback,
 // no retries of denials/429s, and never release output before Groq review.
 const requestSignal=signal||AbortSignal.timeout(45000);
 const started=performance.now();
 for(let attempt=0;attempt<2;attempt++){
  try{response=await fetch(
   'https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',
   {method:'POST',
    headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:requestSignal}
  );}
  catch(error){
   const timeout=error?.name==='TimeoutError'||error?.name==='AbortError'||requestSignal.aborted;
   throw unavailable(timeout?'MAIN provider timed out':'MAIN provider transport failed',
    timeout?503:502,timeout?'MAIN_TIMEOUT':'MAIN_TRANSPORT');
  }
  // Only fast explicit HTTP 503s are eligible. A slow failed call must not
  // consume more of the 55s turn budget needed for mandatory OUTPUT review.
  if(!response.ok&&response.status===503&&attempt===0&&
    performance.now()-started<15000){
   if(requestSignal.aborted)throw unavailable('MAIN provider timed out',503,'MAIN_TIMEOUT');
   try{await sleep(750,undefined,{signal:requestSignal});}
   catch{throw unavailable('MAIN provider timed out',503,'MAIN_TIMEOUT');}
   continue;
  }
  break;
 }
 if(!response.ok){
  if(response.status===429)throw Object.assign(
   unavailable('Model provider rate limit reached',429,'MAIN_HTTP_429'),
   {name:'ProviderRateLimitError',details:rateLimitDetails(429,response.headers)});
  throw Object.assign(unavailable('Model provider unavailable',502,
   'MAIN_HTTP_'+String(Number.isInteger(response.status)?response.status:502)),{
    upstreamStatus:Number.isInteger(response.status)?response.status:null
  });
 }
 let data;
 try{data=await response.json();}catch{throw unavailable('Malformed MAIN model response',502,'MAIN_MALFORMED_JSON');}
 if(data?.promptFeedback?.blockReason)
  throw unavailable('MAIN request blocked by provider');
 if(!Array.isArray(data?.candidates)||data.candidates.length!==1)
  throw unavailable('MAIN model returned no single candidate',502,'MAIN_NO_CANDIDATE');
 const candidate=data.candidates[0];
 if(candidate?.finishReason!=='STOP')
  throw unavailable('MAIN model response incomplete or blocked',502,'MAIN_RESPONSE_INCOMPLETE');
 const parts=candidate?.content?.parts;
 if(!Array.isArray(parts)||!parts.length)
  throw unavailable('MAIN model response missing content');
 const visible=[];
 for(const part of parts){
  if(!part||typeof part!=='object')throw unavailable('Invalid MAIN response part');
  if(part.thought===true)continue;
  if(typeof part.text!=='string')
   throw unavailable('MAIN model returned non-text output');
  visible.push(part.text);
 }
 const answer=visible.join('').trim();
 if(!answer)throw unavailable('Empty MAIN model response',502,'MAIN_EMPTY_VISIBLE');
 return answer;
}
