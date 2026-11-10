import {requireOwner,needLive,json,fail,errorResponse} from '../lib/security.js';
export const config={api:{bodyParser:false}};
export default async function handler(req,res){
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  await requireOwner(req);needLive();
  const type=String(req.headers['content-type']||'');
  if(!/^audio\/(webm|ogg|wav|mpeg|mp4)/.test(type))return fail(res,400,'Unsupported audio type');
  const parts=[];let bytes=0;
  for await(const part of req){bytes+=part.length;if(bytes>5_000_000)return fail(res,413,'Audio too large');parts.push(part);}
  if(bytes<150)return fail(res,400,'Audio is too short');
  const ext=type.includes('ogg')?'ogg':type.includes('wav')?'wav':type.includes('mpeg')?'mp3':'webm';
  const data=new FormData();
  data.set('model','whisper-large-v3-turbo');
  data.set('file',new Blob(parts,{type}),'microphone.'+ext);
  const response=await fetch('https://api.groq.com/openai/v1/audio/transcriptions',{
    method:'POST',headers:{Authorization:'Bearer '+process.env.GROQ_API_KEY},
    body:data,signal:AbortSignal.timeout(45000)
  });
  if(!response.ok)return fail(res,502,'Speech transcription failed');
  const transcript=await response.json();
  return json(res,200,{text:String(transcript.text||'').slice(0,3500)});
 }catch(e){return errorResponse(res,e);}
}