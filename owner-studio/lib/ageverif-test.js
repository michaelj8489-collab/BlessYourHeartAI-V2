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

/* Gate 3 candidate: TEST stays diagnostic; LIVE needs separate explicit approval. */
export function requireAgeverifConfig(){
 if(process.env.AGEVERIF_ENV==='test')return {...requireTestConfig(),mode:'test'};
 if(process.env.AGEVERIF_ENV!=='live'||process.env.AGEVERIF_LIVE_WRITE_ENABLED!=='true')
   throw apiError(503,'AgeVerif LIVE is not authorized');
 const clientId=process.env.AGEVERIF_LIVE_CLIENT_ID;
 const clientSecret=process.env.AGEVERIF_LIVE_CLIENT_SECRET;
 const redirectUri=process.env.AGEVERIF_REDIRECT_URI;
 if(!clientId||!clientSecret||redirectUri!==CALLBACK||
    clientId===process.env.AGEVERIF_CLIENT_ID||
    clientSecret===process.env.AGEVERIF_CLIENT_SECRET)
   throw apiError(503,'AgeVerif LIVE credentials missing or not isolated');
 return {clientId,clientSecret,redirectUri,mode:'live'};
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
// TEST-only normalization: only three recognized levels; never grants assurance.
// In the LIVE integration, provider assurance must be evaluated independently.
const TEST_ASSURANCE_LEVELS = ['STANDARD','ENHANCED','STRICT'];
const TEST_UNRATED_MARKERS = ['MOCK','TEST','SANDBOX','NONE','LOW','MEDIUM','HIGH'];
export function normalizeTestAssurance(value){
  if(typeof value!=='string')return '';
  const trimmed=value.trim();
  // Retain exact documented enum meaning; reject Unicode lookalikes.
  return /^[A-Za-z]+$/.test(trimmed) &&
    TEST_ASSURANCE_LEVELS.includes(trimmed.toUpperCase()) ? trimmed.toUpperCase() : '';
}
// A TEST-only smoke check may complete with explicitly recognized *unrated*
// sandbox markers. These are NOT assurance levels; never persist or grant access.
export function testUnratedMarker(value){
  if(typeof value!=='string')return null;
  const text=value.trim();
  const upper=text.toUpperCase();
  if(/^[A-Za-z]+$/.test(text) && TEST_UNRATED_MARKERS.includes(upper))return upper;
  // Explicit, anchored shapes only; never infer assurance by substring matching.
  const compound=/^(STANDARD|ENHANCED|STRICT)[_-](MOCK|TEST)$/.exec(upper);
  if(compound && /^[A-Za-z_-]+$/.test(text))return 'COMPOUND_'+compound[2];
  const display=/^18\+\s*\(\s*(STANDARD|ENHANCED|STRICT)\s*\)$/.exec(upper);
  if(display && /^[A-Za-z0-9+() ]+$/.test(text))return 'DISPLAY_LABEL';
  return null;
}
// Owner-only TEST troubleshooting display. Do not expose arbitrary strings.
// A strict, short ASCII tier label is shown only when it passes a denylist;
// everything else is REDACTED. This is a reviewed debugging concession,
// NOT a guarantee that every unknown provider value is non-sensitive.
export function testTierPreview(value){
  if(typeof value!=='string')return 'REDACTED';
  const v=value.trim();
  if(v.length<1 || v.length>24 || !/^[A-Za-z_ -]+$/.test(v))return 'REDACTED';
  if(/PRIVATE|SECRET|TOKEN|AUTH|KEY|UID|COUNTRY|CANARY|PASSWORD|EMAIL|PERSON|IDENTITY|USER|NAME|SESSION/i.test(v))
    return 'REDACTED';
  return v.toUpperCase().replace(/ /g,'_');
}
// Field-shape classification uses fixed labels only; optional TEST owner preview
// is bounded and redacted in testEvidenceFailures below.
export function testAssuranceShapeFailure(resources){
  if(!Object.hasOwn(resources,'assurance_level'))return 'MISSING';
  if(resources.assurance_level===null)return 'NULL';
  if(typeof resources.assurance_level!=='string')return 'NON_STRING';
  if(!TEST_ASSURANCE_LEVELS.includes(normalizeTestAssurance(resources.assurance_level)))
    return 'UNSUPPORTED_STRING';
  return null;
}
// TEST-only field diagnostics: verification, expiry and threshold remain strict.
// The optional owner-only tier preview is bounded, but requires privacy review.
export function testEvidenceFailures(v, nowSeconds=Math.floor(Date.now()/1000)){
  if(!v || typeof v!=='object' || Array.isArray(v))return ['RESOURCES_NOT_OBJECT'];
  const failed=[];
  if(v.verified!==true)failed.push('VERIFIED_NOT_TRUE');
  if(!Number.isSafeInteger(v.expires_at) || v.expires_at<=nowSeconds)
    failed.push('EXPIRY_INVALID_OR_EXPIRED');
  if(!Number.isSafeInteger(v.age_threshold) || v.age_threshold<18)
    failed.push('THRESHOLD_INVALID_OR_BELOW_18');
  const assuranceShape = testAssuranceShapeFailure(v);
  if(assuranceShape && !testUnratedMarker(v.assurance_level)){
    const detail=assuranceShape==='UNSUPPORTED_STRING' ? ':PREVIEW_'+testTierPreview(v.assurance_level) : '';
    failed.push('ASSURANCE_UNRECOGNIZED:'+assuranceShape+detail);
  }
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
  // TEST-only: allow known untrusted sandbox marker to complete protocol smoke
  // without making it a canonical assurance level or storing age evidence.
  const failures = testEvidenceFailures(v);
  if(failures.length)
    throw apiError(403,'TEST verification evidence was insufficient ['+failures.join(',')+']');
  // Deliberately omit UID, country, expiry, token and raw resources from responses.
  const canonicalLevel=normalizeTestAssurance(v.assurance_level);
  if(!canonicalLevel){
    // Protocol smoke check only. No recognized assurance level was established.
    return {ok:true,mode:'TEST_DIAGNOSTIC_ONLY',persisted:false,
      verified:true,ageThresholdMet:true,assuranceLevel:null,
      assuranceRecognized:false,testOutcome:'UNRATED_TEST_MARKER'};
  }
  return {ok:true,mode:'TEST_DIAGNOSTIC_ONLY',persisted:false,
    verified:true,ageThresholdMet:true,assuranceLevel:canonicalLevel,
    assuranceRecognized:true};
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
