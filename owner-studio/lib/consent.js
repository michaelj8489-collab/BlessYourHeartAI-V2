// Elevated-mode release is deliberately disabled unless ALL independent gates pass.
// No browser-side permission record is authoritative: every grant lives in Postgres.
export function highTonesEnabled(){
 return process.env.HIGH_TONES_ENABLED==='true' &&
   process.env.HIGH_TONES_REVIEW_APPROVED==='true' &&
   process.env.AGE_ASSURANCE_VERIFIED==='true';
}
export const ELEVATED_MODES=Object.freeze(['FRIDAY','SATURDAY_NIGHT']);
const validSession=id=>typeof id==='string'&&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

async function rpc(req,name,payload){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 const bearer=String(req?.headers?.authorization||'');
 if(!url||!key||!/^Bearer [a-zA-Z0-9._-]+$/.test(bearer))
  throw Object.assign(new Error('Consent authority unavailable'),{status:503});
 const response=await fetch(url.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{
  method:'POST',
  headers:{apikey:key,Authorization:bearer,'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify(payload),
  signal:AbortSignal.timeout(10000)
 });
 if(!response.ok)throw Object.assign(new Error('Consent authority unavailable'),{status:503});
 return response.json();
}
// A server-only verified-provider assertion, NOT an environment flag or
// app.user_metadata, must exist in bless_private.age_assurance.
export async function ageAssured(req){
 if(!highTonesEnabled())return false;
 try{return await rpc(req,'bless_owner_age_assured',{})===true;}
 catch{return false;}
}
export async function consentRpc(req,{action,sessionId,mode=null,challenge=null,answer=null,grant=null}){
 if(!validSession(sessionId)||!['start','confirm','check','revoke'].includes(action))
  throw Object.assign(new Error('Invalid consent request'),{status:400});
 if(action!=='revoke'&&!ELEVATED_MODES.includes(mode))
  throw Object.assign(new Error('Invalid elevated mode'),{status:400});
 if(action==='check'&&(typeof grant!=='string'||grant.length<32||grant.length>200))
  return false;
 if(action==='confirm'&&(typeof challenge!=='string'||challenge.length<32||challenge.length>200||
   !['YES','YES_I_HAVE_BEEN_WARNED'].includes(answer)))
  return null;
 return rpc(req,'bless_consent_transaction',{
  p_action:action,p_session_id:sessionId,p_mode:mode,
  p_challenge:challenge,p_answer:answer,p_grant:grant
 });
}
export async function validConsentGrant(req,sessionId,mode,grant){
 if(!highTonesEnabled()||!ELEVATED_MODES.includes(mode))return false;
 try{return await consentRpc(req,{action:'check',sessionId,mode,grant})===true;}
 catch{return false;}
}
