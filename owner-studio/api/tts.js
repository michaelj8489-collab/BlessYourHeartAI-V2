import {createHash} from 'node:crypto';
import {requireOwner,needLive,ticketClaims,fail,errorResponse} from '../lib/security.js';
import {ageAssured,validConsentGrant,ELEVATED_MODES} from '../lib/consent.js';
import {welcomeScript} from '../lib/onboarding.js';

// Fixed-code diagnostics only. No speech, credentials, voice IDs, tickets,
// consent grants, provider error bodies, raw header values, or exceptions.
const httpCode=status=>status===400||status===422?'BAD_REQUEST':
 status===401?'AUTH_FAILED':status===402?'BILLING_REQUIRED':
 status===403?'PERMISSION_DENIED':status===404?'VOICE_OR_ROUTE_NOT_FOUND':
 status===429?'RATE_LIMITED':status>=500&&status<=599?'PROVIDER_5XX':
 'UNCLASSIFIED_RESPONSE';
function responseStatus(response){
 try{return Number.isInteger(response?.status)&&response.status>=100&&response.status<=599
  ?response.status:null;}catch{return null;}
}
function requestIdFingerprint(response){
 try{
  const value=response?.headers?.get?.('request-id')||response?.headers?.get?.('x-request-id');
  // Provider IDs have no verified public format; accept only bounded opaque
  // alphanumerics/hyphens and HASH rather than recording their raw contents.
  if(typeof value!=='string'||!/^[A-Za-z0-9-]{16,64}$/.test(value))return null;
  return createHash('sha256').update(value,'utf8').digest('hex');
 }catch{return null;}
}
function warnProvider(phase,code,response){
 const status=responseStatus(response),fingerprint=requestIdFingerprint(response);
 try{console.warn('[tts-provider]',JSON.stringify({stage:'ELEVENLABS',phase,code,
  providerHttpStatus:status,...(fingerprint?{requestIdSha256:fingerprint}:{})}));}catch{}
}
function warnDelivery(code){
 try{console.warn('[tts-delivery]',JSON.stringify({stage:'CLIENT_DELIVERY',code}));}catch{}
}
function warnTransport(error,phase,timeoutSignal,clientSignal,response){
 // Closing the browser/audio player is normal, not an ElevenLabs incident.
 if(clientSignal.aborted)return;
 const code=timeoutSignal.aborted||error?.name==='TimeoutError'?'TIMEOUT':
  error?.name==='AbortError'?'ABORTED':phase==='stream'?'STREAM_ERROR':'TRANSPORT_ERROR';
 warnProvider(phase,code,response);
}
function unexpectedAudioType(response){
 try{
  const type=response?.headers?.get?.('content-type');
  return typeof type==='string'&&type.length>0&&
   !/^\s*(?:audio\/mpeg|application\/octet-stream)\s*(?:;|$)/i.test(type);
 }catch{return false;}
}
export default async function handler(req,res){
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  const owner=await requireOwner(req);needLive();
  const key=process.env.ELEVENLABS_API_KEY,voice=process.env.ELEVENLABS_VOICE_ID;
  if(!key||!voice)return fail(res,503,'ElevenLabs chosen voice is not configured');
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  // A recorded welcome is fixed, owner-authenticated product copy, not a freeform TTS bypass.
  const spoken=body?.welcome!==undefined?welcomeScript(body.welcome):body?.text;
  if(typeof spoken!=='string'||spoken.length>7000)
   return fail(res,403,'Only a fixed welcome or independently reviewed recent reply can be spoken');
  const claim=body?.welcome===undefined?ticketClaims(body.ticket,owner.id,spoken):null;
  if(body?.welcome===undefined&&!claim)
   return fail(res,403,'Only a fixed welcome or independently reviewed recent reply can be spoken');
  // An old speech ticket must NOT play Friday/Saturday speech after consent
  // has been revoked (even if its 90-second HMAC is still cryptographically valid).
  if(claim&&ELEVATED_MODES.includes(claim.mode)&&
    (!await ageAssured(req)||
     !await validConsentGrant(req,claim.sessionId,claim.mode,body.consentGrant)))
   return fail(res,403,'Elevated speech consent has expired or been withdrawn');
  const controller=new AbortController(),timeoutSignal=AbortSignal.timeout(45000);
  // Response close indicates browser disconnect; request close fires even on normal body completion.
  res.on('close',()=>controller.abort());
  let external;
  try{
   external=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(voice)+'/stream?output_format=mp3_44100_128',{
    method:'POST',headers:{'xi-api-key':key,'Content-Type':'application/json'},
    body:JSON.stringify({text:spoken.replace(/\*\*/g,''),model_id:'eleven_v4',voice_settings:{stability:0.5,similarity_boost:0.75}}),
    signal:AbortSignal.any([controller.signal,timeoutSignal])
   });
  }catch(e){warnTransport(e,'fetch',timeoutSignal,controller.signal,null);throw e;}
  if(!external.ok||!external.body){
   warnProvider('fetch',external.ok?'MISSING_AUDIO_BODY':httpCode(responseStatus(external)),external);
   return fail(res,502,'Speech provider unavailable');
  }
  if(unexpectedAudioType(external))warnProvider('stream','UNEXPECTED_CONTENT_TYPE',external);
  res.statusCode=200;
  res.setHeader('Content-Type','audio/mpeg');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  let reader;
  try{reader=external.body.getReader();}
  catch(e){warnTransport(e,'stream',timeoutSignal,controller.signal,external);throw e;}
  let bytes=0;
  for(;;){
   if(res.destroyed)break;
   let chunk;
   try{
    chunk=await reader.read();
    if(!chunk||typeof chunk.done!=='boolean')throw new TypeError('Invalid audio read result');
   }catch(e){warnTransport(e,'stream',timeoutSignal,controller.signal,external);throw e;}
   if(res.destroyed)break;
   if(chunk.done){
    if(bytes===0&&!controller.signal.aborted)warnProvider('stream','EMPTY_AUDIO_STREAM',external);
    break;
   }
   let audio;
   try{audio=Buffer.from(chunk.value);}
   catch(e){warnProvider('stream','INVALID_AUDIO_CHUNK',external);throw e;}
   if(audio.length===0)continue;
   try{res.write(audio);}
   catch(e){if(!res.destroyed)warnDelivery('WRITE_ERROR');throw e;}
   bytes+=audio.length;
  }
  if(!res.destroyed){
   try{res.end();}catch(e){warnDelivery('END_ERROR');throw e;}
  }
 }catch(e){if(!res.headersSent)return errorResponse(res,e);try{res.end();}catch{}}
}
