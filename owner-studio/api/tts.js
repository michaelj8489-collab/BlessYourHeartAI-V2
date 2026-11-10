import {requireOwner,needLive,verifyTicket,fail,errorResponse} from '../lib/security.js';
import {welcomeScript} from '../lib/onboarding.js';
export default async function handler(req,res){
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  const owner=await requireOwner(req);needLive();
  const key=process.env.ELEVENLABS_API_KEY,voice=process.env.ELEVENLABS_VOICE_ID;
  if(!key||!voice)return fail(res,503,'ElevenLabs chosen voice is not configured');
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  // A recorded welcome is fixed, owner-authenticated product copy, not a freeform TTS bypass.
  const spoken=body?.welcome!==undefined?welcomeScript(body.welcome):body?.text;
  if(typeof spoken!=='string'||spoken.length>7000||
     (body?.welcome===undefined&&!verifyTicket(body.ticket,owner.id,spoken)))
   return fail(res,403,'Only a fixed welcome or independently reviewed recent reply can be spoken');
  const controller=new AbortController();
  // Response close indicates browser disconnect; request close fires even on normal body completion.
  res.on('close',()=>controller.abort());
  const external=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(voice)+'/stream?output_format=mp3_44100_128',{
    method:'POST',headers:{'xi-api-key':key,'Content-Type':'application/json'},
    body:JSON.stringify({text:spoken.replace(/\*\*/g,''),model_id:'eleven_v4',voice_settings:{stability:0.5,similarity_boost:0.75}}),
    signal:AbortSignal.any([controller.signal,AbortSignal.timeout(45000)])
  });
  if(!external.ok||!external.body)return fail(res,502,'Speech provider unavailable');
  res.statusCode=200;
  res.setHeader('Content-Type','audio/mpeg');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const reader=external.body.getReader();
  for(;;){const {done,value}=await reader.read();if(done||res.destroyed)break;res.write(Buffer.from(value));}
  if(!res.destroyed)res.end();
 }catch(e){if(!res.headersSent)return errorResponse(res,e);try{res.end();}catch{}}
}