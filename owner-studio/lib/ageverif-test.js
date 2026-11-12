// Gate 2 REVIEW DRAFT. TEST ONLY. No live assurance writes anywhere in this module.
import {createHash, randomBytes} from 'node:crypto';

const CALLBACK = 'https://blessyourheartai.live/api/age-callback';
const SITE_ORIGIN = 'https://blessyourheartai.live';
const API_BASE = 'https://api.ageverif.com/v1/oauth2';

export function apiError(status, message){return Object.assign(new Error(message), {status});}
export function requireTestConfig(){
  if(process.env.AGEVERIF_ENV !== 'test')
    throw apiError(503, 'AgeVerif TEST-only integration is disabled');
  const {AGEVERIF_CLIENT_ID:clientId, AGEVERIF_CLIENT_SECRET:clientSecret,
    AGEVERIF_REDIRECT_URI:redirectUri} = process.env;
  if(!clientId || !clientSecret || redirectUri !== CALLBACK)
    throw apiError(503, 'AgeVerif TEST configuration is incomplete');
  return {clientId, clientSecret, redirectUri};
}
export function requireSameOrigin(req){
  if(req.headers.origin !== SITE_ORIGIN)
    throw apiError(403, 'Unexpected request origin');
}
export function newState(){return randomBytes(32).toString('base64url');}
export function validState(state){return typeof state==='string' && /^[A-Za-z0-9_-]{43}$/.test(state);}
export function stateHash(state){return createHash('sha256').update(state).digest('hex');}
export async function stateRpc(req, operation, state){
  const rpc = operation==='begin' ? 'bless_ageverif_state_begin' :
    operation==='consume' ? 'bless_ageverif_state_consume' : null;
  if(!rpc || !validState(state))throw apiError(400,'Invalid OAuth state');
  const response = await fetch(process.env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/'+rpc,{
    method:'POST',
    headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,
      Authorization:req.headers.authorization, 'Content-Type':'application/json'},
    body:JSON.stringify({p_state_hash:stateHash(state)}),
    signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw apiError(503, 'OAuth state authority unavailable');
  return (await response.json())===true;
}
export function ageverifAuthorizationUrl(clientId, redirectUri, state){
  const url = new URL(API_BASE+'/checker');
  url.search = new URLSearchParams({response_type:'code',client_id:clientId,
    redirect_uri:redirectUri,scope:'read',state}).toString();
  return url.toString();
}
// TEST-only field-level diagnostics: deterministic and free of raw response data.
// This function does not change the acceptance criteria; it only identifies
// which of the original fail-closed checks did not pass.
export function testEvidenceFailures(v, nowSeconds=Math.floor(Date.now()/1000)){
  if(!v || typeof v!=='object' || Array.isArray(v))return ['RESOURCES_NOT_OBJECT'];
  const failed=[];
  if(v.verified!==true)failed.push('VERIFIED_NOT_TRUE');
  if(!Number.isSafeInteger(v.expires_at) || v.expires_at<=nowSeconds)
    failed.push('EXPIRY_INVALID_OR_EXPIRED');
  if(!Number.isSafeInteger(v.age_threshold) || v.age_threshold<18)
    failed.push('THRESHOLD_INVALID_OR_BELOW_18');
  if(!['STANDARD','ENHANCED','STRICT'].includes(v.assurance_level))
    failed.push('ASSURANCE_UNRECOGNIZED');
  return failed;
}

export async function exchangeTestCode(config, code){
  const response = await fetch(API_BASE+'/token',{
    method:'POST',
    headers:{Authorization:'Basic '+Buffer.from(config.clientId+':'+config.clientSecret).toString('base64'),
      'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:config.redirectUri}),
    signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)throw apiError(502, 'AgeVerif TEST token exchange failed');
  const token = await response.json();
  if(token?.token_type!=='Bearer'||typeof token?.access_token!=='string'||!token.access_token)
    throw apiError(502,'Unexpected AgeVerif TEST token response');
  const resourceResponse = await fetch(API_BASE+'/resources',{
    headers:{Authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(15000)
  });
  if(!resourceResponse.ok)throw apiError(502,'AgeVerif TEST resources unavailable');
  const payload = await resourceResponse.json();
  const v = payload?.resources;
  // Diagnostic reports allowlisted failed check names, NEVER AgeVerif values.
  // Crucially, all four checks remain fail-closed even for a mock challenge.
  const failures = testEvidenceFailures(v);
  if(failures.length)
    throw apiError(403,'TEST verification evidence was insufficient ['+failures.join(',')+']');
  // Deliberately omit UID, country, expiry, token and raw resources from responses.
  return {ok:true,mode:'TEST_DIAGNOSTIC_ONLY',persisted:false,
    verified:true,ageThresholdMet:true,assuranceLevel:v.assurance_level};
}

// Strictly classify bad input as a client error; never surface raw JSON bodies.
export function parseJsonBody(body){
  let value=body;
  if(typeof body==='string'){
    try{value=JSON.parse(body);}
    catch{throw apiError(400,'Malformed JSON request body');}
  }
  if(!value || typeof value!=='object' || Array.isArray(value))
    throw apiError(400,'Invalid request body');
  return value;
}
