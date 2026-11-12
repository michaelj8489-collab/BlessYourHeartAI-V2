// Gate 3 REVIEW ONLY. No user-facing payload includes provider identifiers.
import {createHmac} from 'node:crypto';
import {apiError} from './ageverif-test.js';
const API='https://api.ageverif.com/v1/oauth2';
export function validLiveResources(v,now=Math.floor(Date.now()/1000)){
 return v!==null&&typeof v==='object'&&!Array.isArray(v)&&v.verified===true&&
  Number.isSafeInteger(v.age_threshold)&&v.age_threshold>=18&&
  Number.isSafeInteger(v.expires_at)&&v.expires_at>now&&
  ['STANDARD','ENHANCED','STRICT'].includes(v.assurance_level)&&
  typeof v.uid==='string'&&/^[A-Za-z0-9_-]{8,200}$/.test(v.uid);
}
export async function exchangeLiveCode(config,code){
 if(config?.mode!=='live'||typeof code!=='string'||code.length<8||code.length>2048)
  throw apiError(503,'AgeVerif LIVE not configured');
 const tokenResponse=await fetch(API+'/token',{method:'POST',headers:{
   Authorization:'Basic '+Buffer.from(config.clientId+':'+config.clientSecret).toString('base64'),
   'Content-Type':'application/x-www-form-urlencoded'
  },body:new URLSearchParams({grant_type:'authorization_code',code,
    redirect_uri:config.redirectUri}),signal:AbortSignal.timeout(15000)});
 if(!tokenResponse.ok)throw apiError(502,'AgeVerif LIVE token exchange failed');
 const token=await tokenResponse.json();
 if(token?.token_type!=='Bearer'||typeof token.access_token!=='string'||
    !token.access_token||token.access_token.length>8192)
  throw apiError(502,'AgeVerif LIVE token response invalid');
 const response=await fetch(API+'/resources',{headers:{
   Authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw apiError(502,'AgeVerif LIVE resources unavailable');
 const json=await response.json();
 if(!validLiveResources(json?.resources))
  throw apiError(403,'AgeVerif LIVE verification evidence insufficient');
 const v=json.resources;
 return {uid:v.uid,assuranceLevel:v.assurance_level,
   ageThreshold:v.age_threshold,expiresAt:v.expires_at};
}
export function attestationDigest(ownerId,clientId,uid,key){
 if(typeof key!=='string'||key.length<32||
    typeof ownerId!=='string'||!/^[0-9a-f-]{36}$/i.test(ownerId)||
    typeof clientId!=='string'||!clientId||
    typeof uid!=='string'||!/^[A-Za-z0-9_-]{8,200}$/.test(uid))
  throw apiError(503,'Assurance digest authority unavailable');
 return createHmac('sha256',key).update(JSON.stringify([
  'bless-ageverif-live-v1',ownerId,clientId,uid])).digest('hex');
}
export async function recordLiveAssurance(ownerId,config,v){
 if(config?.mode!=='live'||process.env.AGEVERIF_ENV!=='live'||
    process.env.AGEVERIF_LIVE_WRITE_ENABLED!=='true')
  throw apiError(503,'LIVE persistence unauthorized');
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const hmacKey=process.env.AGEVERIF_ATTESTATION_HMAC_KEY;
 if(!url||!/^https:\/\//.test(url)||!key||key.length<32||
    !hmacKey||hmacKey.length<32)
  throw apiError(503,'LIVE persistence authority unavailable');
 if(!Number.isSafeInteger(v.expiresAt)||!Number.isFinite(v.expiresAt*1000))
  throw apiError(403,'LIVE expiry invalid');
 const digest=attestationDigest(ownerId,config.clientId,v.uid,hmacKey);
 const response=await fetch(url.replace(/\/$/,'')+
  '/rest/v1/rpc/bless_ageverif_record_assurance',{
  method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,
    'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({p_owner_id:ownerId,p_attestation_digest:digest,
    p_assurance_level:v.assuranceLevel,p_age_threshold:v.ageThreshold,
    p_expires_at:new Date(v.expiresAt*1000).toISOString()}),
  signal:AbortSignal.timeout(10000)
 });
 if(!response.ok)throw apiError(503,'Age-assurance write unavailable');
 if(await response.json()!==true)
  throw apiError(403,'Age assurance rejected by private ledger');
 return true;
}
