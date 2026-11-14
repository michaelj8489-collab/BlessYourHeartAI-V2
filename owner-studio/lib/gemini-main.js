/**
 * Preview-only candidate for the MAIN conversational model.
 * The existing Groq INPUT and OUTPUT safeguard calls remain independent.
 * No provider call is made without the existing owner/consent/live gates.
 */
import {rateLimitDetails} from './rate-limit.js';

export const GEMINI_MAIN_MODEL='gemini-3.8-flash';

function unavailable(message,status=502){
 return Object.assign(new Error(message),{status});
}

export function selectedMainProvider(){
 const provider=process.env.MAIN_PROVIDER||'groq';
 if(provider!=='groq'&&provider!=='gemini')
  throw unavailable('MAIN provider configuration is invalid',503);
 return provider;
}

export function requireGeminiMainKey(){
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
   thinkingConfig:{thinkingLevel:'MEDIUM'},
   // Thinking tokens count toward this limit; the existing 7000-character
   // reviewed-delivery bound still applies to the resulting visible text.
   maxOutputTokens:8192
  }
 };
 // No explicit temperature, safetySettings, tools, or search.
 const response=await fetch(
  'https://generativelanguage.googleapis.com/v1beta/models/'+GEMINI_MAIN_MODEL+':generateContent',
  {method:'POST',
   headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:signal||AbortSignal.timeout(45000)}
 );
 if(!response.ok){
  if(response.status===429)throw Object.assign(
   unavailable('Model provider rate limit reached',429),
   {name:'ProviderRateLimitError',details:rateLimitDetails(429,response.headers)});
  throw unavailable('Model provider unavailable');
 }
 let data;
 try{data=await response.json();}catch{throw unavailable('Malformed MAIN model response');}
 if(data?.promptFeedback?.blockReason)
  throw unavailable('MAIN request blocked by provider');
 if(!Array.isArray(data?.candidates)||data.candidates.length!==1)
  throw unavailable('MAIN model returned no single candidate');
 const candidate=data.candidates[0];
 if(candidate?.finishReason!=='STOP')
  throw unavailable('MAIN model response incomplete or blocked');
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
 if(!answer)throw unavailable('Empty MAIN model response');
 return answer;
}
