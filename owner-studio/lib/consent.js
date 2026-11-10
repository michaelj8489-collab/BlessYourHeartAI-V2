import {createHmac,timingSafeEqual} from 'node:crypto';

// This switch is intentionally OFF in the current Preview. Configuration flags
// are not themselves evidence of completed independent review or age assurance.
export function highTonesEnabled(){
 return process.env.HIGH_TONES_ENABLED==='true' &&
   process.env.HIGH_TONES_REVIEW_APPROVED==='true' &&
   process.env.AGE_ASSURANCE_VERIFIED==='true';
}
export const ELEVATED_MODES=Object.freeze(['FRIDAY','SATURDAY_NIGHT']);
const validSession=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/i.test(id);
const key=()=>typeof process.env.SPEECH_SIGNING_SECRET==='string'&&
  process.env.SPEECH_SIGNING_SECRET.length>=32?process.env.SPEECH_SIGNING_SECRET:null;
function signed(data){
 const secret=key();if(!secret)return null;
 const payload=Buffer.from(JSON.stringify(data)).toString('base64url');
 const mac=createHmac('sha256',secret).update('bless-consent-v1:'+payload).digest('base64url');
 return payload+'.'+mac;
}
function inspect(raw,uid,sid,mode){
 const secret=key();
 if(!secret||typeof raw!=='string'||raw.length>900||!validSession(sid)||
    !ELEVATED_MODES.includes(mode))return null;
 const p=raw.split('.');if(p.length!==2)return null;
 const mac=createHmac('sha256',secret).update('bless-consent-v1:'+p[0]).digest('base64url');
 const a=Buffer.from(mac),b=Buffer.from(p[1]);if(a.length!==b.length||!timingSafeEqual(a,b))return null;
 try{
  const d=JSON.parse(Buffer.from(p[0],'base64url').toString('utf8'));
  if(d.v!==1||d.uid!==uid||d.sid!==sid||d.mode!==mode||
     !Number.isSafeInteger(d.expires)||d.expires<=Date.now()||
     d.expires>Date.now()+2*60*60*1000+5000)return null;
  return d;
 }catch{return null;}
}
function issue(uid,sid,mode,stage,ttlMs){
 if(!validSession(sid)||typeof uid!=='string'||!ELEVATED_MODES.includes(mode))return null;
 return signed({v:1,uid,sid,mode,stage,expires:Date.now()+ttlMs});
}
export function consentStart(uid,sid,mode){
 if(!highTonesEnabled()||!ELEVATED_MODES.includes(mode))return null;
 const challenge=issue(uid,sid,mode,mode==='FRIDAY'?'friday-ask':'saturday-ask1',10*60*1000);
 if(!challenge)return null;
 return {stage:1,challenge,prompt:mode==='FRIDAY'?
  'Friday gets noticeably more direct: stronger sarcasm, comfortable profanity, playful roasting, and less cushioning when I think you’re making a bad call. You sure?':
  'SATURDAY NIGHT! is maximum personality: frequent profanity, aggressive-but-affectionate roasting, dramatic reactions, and extremely blunt challenge when your reasoning earns it. Truth, evidence, safety, and vulnerability boundaries do not loosen. You sure?'};
}
export function consentAdvance(uid,sid,mode,challenge,answer){
 if(!highTonesEnabled())return null;
 const d=inspect(challenge,uid,sid,mode);
 if(!d||!['friday-ask','saturday-ask1','saturday-ask2'].includes(d.stage))return null;
 if(d.stage==='saturday-ask2'&&answer!=='YES_I_HAVE_BEEN_WARNED')return null;
 if(d.stage!=='saturday-ask2'&&answer!=='YES')return null;
 if(d.stage==='saturday-ask1'){
  return {stage:2,challenge:issue(uid,sid,mode,'saturday-ask2',10*60*1000),
   prompt:'Okay. You SURE you’re sure? Saturday Night may sometimes roast YOU, not just the idea, when you have clearly walked into the joke and no vulnerability boundary is involved. Your facts, dignity, and safety still matter. Are you sure and have you been warned?'};
 }
 return {stage:'granted',grant:issue(uid,sid,mode,'granted',2*60*60*1000)};
}
export function validConsentGrant(raw,uid,sid,mode){
 if(!highTonesEnabled())return false;
 return inspect(raw,uid,sid,mode)?.stage==='granted';
}
