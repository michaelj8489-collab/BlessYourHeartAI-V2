/**
 * OFFLINE SYNTHETIC EVIDENCE PROVENANCE EXPERIMENT, not source verification.
 *
 * Only fictional evidence bytes. A "witness" signing a digest and a separate
 * "assessor" signing its metadata cannot prove the evidence is real, truthful,
 * independent, current or relevant. No production keys, network, memory,
 * live reviewer, model access, answer release or constitutional authority.
 */
import {createHash,createPublicKey,KeyObject,randomBytes,verify as verifySignature}
  from 'node:crypto';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const VERSION=1;
const EXHIBIT_KEYS=Object.freeze([
  'version','policySha256','receiptId','attemptId','nonce',
  'sourceId','sourceRootId','claimId','side','grade','sourceKind','contentSha256'
]);
const REQUEST_KEYS=Object.freeze([
  'receiptId','attemptId','sourceId','sourceRootId','claimId',
  'side','grade','sourceKind','content'
]);
const ATTESTATION_KEYS=Object.freeze(['role','keyId','verdict','exhibit','signature']);
const HEX64=/^[a-f0-9]{64}$/;
const HEX48=/^[a-f0-9]{48}$/;
const ID=/^[a-z][a-z0-9-]{2,63}$/;
const GRADES=['A','B','C','D','E'];
const SOURCE_KINDS=['SYNTHETIC_ORIGINAL','SYNTHETIC_REPOST','SYNTHETIC_NOTE'];
const ALLOWED_ROLES=Object.freeze({WITNESS:['OBSERVED'],ASSESSOR:['ASSESSED','UNRESOLVED']});
const ownPlain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
  Object.getPrototypeOf(v)===Object.prototype;
const exact=(v,keys)=>ownPlain(v)&&
  Object.keys(v).sort().join('|')===[...keys].sort().join('|');
const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
const result=(status,reason,extra={})=>Object.freeze({
  status,reason,syntheticOnly:true,releaseAuthorized:false,
  delivered:false,liveModelCalled:false,releasedText:null,
  gateAction:decideOutput().action,...extra
});

function validExhibit(e){
  return exact(e,EXHIBIT_KEYS)&&e.version===VERSION&&
    e.policySha256===PINNED_CONSTITUTION_SHA256&&
    Number.isSafeInteger(e.receiptId)&&e.receiptId>0&&
    Number.isSafeInteger(e.attemptId)&&e.attemptId>0&&
    typeof e.nonce==='string'&&HEX48.test(e.nonce)&&
    [e.sourceId,e.sourceRootId,e.claimId].every(x=>
      typeof x==='string'&&ID.test(x))&&
    ['FOR','AGAINST'].includes(e.side)&&
    GRADES.includes(e.grade)&&SOURCE_KINDS.includes(e.sourceKind)&&
    typeof e.contentSha256==='string'&&HEX64.test(e.contentSha256);
}

export function createOfflineEvidenceExhibit(args){
  if(!exact(args,REQUEST_KEYS)||!Number.isSafeInteger(args.receiptId)||
     args.receiptId<=0||!Number.isSafeInteger(args.attemptId)||args.attemptId<=0||
     [args.sourceId,args.sourceRootId,args.claimId].some(x=>
       typeof x!=='string'||!ID.test(x))||
     !['FOR','AGAINST'].includes(args.side)||!GRADES.includes(args.grade)||
     !SOURCE_KINDS.includes(args.sourceKind)||
     typeof args.content!=='string'||!args.content.trim()||
     args.content.length>2048)
    throw new TypeError('Only bounded, explicit synthetic exhibit records are permitted');
  return Object.freeze({
    version:VERSION,policySha256:PINNED_CONSTITUTION_SHA256,
    receiptId:args.receiptId,attemptId:args.attemptId,
    nonce:randomBytes(24).toString('hex'),
    sourceId:args.sourceId,sourceRootId:args.sourceRootId,
    claimId:args.claimId,side:args.side,grade:args.grade,
    sourceKind:args.sourceKind,contentSha256:sha(args.content)
  });
}

/** Test signer contract only. Signing keys never belong in this module. */
export function offlineEvidenceSignaturePayload(exhibit,role,verdict){
  if(!validExhibit(exhibit)||!Object.hasOwn(ALLOWED_ROLES,role)||
     !ALLOWED_ROLES[role].includes(verdict))
    throw new TypeError('Malformed source attestation payload');
  const ordered=Object.fromEntries(EXHIBIT_KEYS.map(key=>[key,exhibit[key]]));
  return Buffer.from(JSON.stringify({
    domain:'BlessYourHeartAI/OFFLINE-SYNTHETIC-EVIDENCE/v1',
    role,verdict,...ordered
  }),'utf8');
}
function keyInfo(trust){
  if(!exact(trust,['keyId','publicKey'])||
     typeof trust.keyId!=='string'||!ID.test(trust.keyId))return null;
  try{
    const key=trust.publicKey instanceof KeyObject&&trust.publicKey.type==='public'?
      trust.publicKey:createPublicKey(trust.publicKey);
    if(key.type!=='public'||key.asymmetricKeyType!=='ed25519')return null;
    return {keyId:trust.keyId,key,
      fingerprint:sha(key.export({format:'der',type:'spki'}).toString('base64'))};
  }catch{return null;}
}
function validSignature({record,role,trust,exhibit}){
  if(!exact(record,ATTESTATION_KEYS)||record.role!==role||
     record.keyId!==trust.keyId||
     !ALLOWED_ROLES[role].includes(record.verdict)||
     !exact(record.exhibit,EXHIBIT_KEYS))return false;
  for(const key of EXHIBIT_KEYS)if(record.exhibit[key]!==exhibit[key])return false;
  if(typeof record.signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(record.signature))
    return false;
  const bytes=Buffer.from(record.signature,'base64');
  if(bytes.length!==64||bytes.toString('base64')!==record.signature)return false;
  try{
    return verifySignature(null,offlineEvidenceSignaturePayload(
      exhibit,role,record.verdict),trust.key,bytes);
  }catch{return false;}
}

/**
 * Cryptographic content-digest and signed-metadata consistency, NOT truth.
 * Claimed grades and sourceRootIds are assertions inside test envelopes, not
 * independently corroborated facts or permission to modify operating policy.
 */
export function verifyOfflineEvidenceProvenance(args){
  // Trust-boundary inputs can be null, arrays, primitives or malformed; none
  // may escape as uncaught errors or trigger an unchecked fallback.
  if(!ownPlain(args))return result('DENY','INVALID_OR_UNPINNED_EXHIBIT');
  const {exhibit,currentContent,witnessAttestation,assessmentAttestation,
    witnessTrust,assessmentTrust}=args;
  if(!validExhibit(exhibit))return result('DENY','INVALID_OR_UNPINNED_EXHIBIT');
  if(typeof currentContent!=='string'||sha(currentContent)!==exhibit.contentSha256)
    return result('DENY','EXHIBIT_BYTES_CHANGED_AFTER_SIGNING');
  const a=keyInfo(witnessTrust),b=keyInfo(assessmentTrust);
  if(!a||!b||a.keyId===b.keyId||a.fingerprint===b.fingerprint)
    return result('DENY','DISTINCT_TRUST_ROOTS_NOT_PROVEN');
  if(!validSignature({record:witnessAttestation,role:'WITNESS',trust:a,exhibit}))
    return result('DENY','WITNESS_SIGNATURE_INVALID');
  if(!validSignature({record:assessmentAttestation,role:'ASSESSOR',trust:b,exhibit}))
    return result('DENY','ASSESSOR_SIGNATURE_INVALID');
  if(assessmentAttestation.verdict==='UNRESOLVED')
    return result('HOLD','ASSESSOR_DECLARED_UNRESOLVED');
  return result('OFFLINE_SIGNATURES_VERIFIED_NOT_TRUTH','TEST_ENVELOPE_ONLY',{
    sourceId:exhibit.sourceId,sourceRootId:exhibit.sourceRootId,
    claimId:exhibit.claimId,side:exhibit.side,claimedGrade:exhibit.grade,
    receiptId:exhibit.receiptId,attemptId:exhibit.attemptId
  });
}

/**
 * Source-root grouping happens only after every synthetic envelope validates.
 * Repetition under one asserted origin is not independent corroboration.
 * This method also cannot detect two undisclosed aliases for one real origin.
 */
export function groupOfflineSignedExhibits(envelopes){
  if(!Array.isArray(envelopes)||envelopes.length<1||envelopes.length>12)
    return result('DENY','INVALID_BATCH');
  const verified=[];
  for(const envelope of envelopes){
    const v=verifyOfflineEvidenceProvenance(envelope);
    if(v.status!=='OFFLINE_SIGNATURES_VERIFIED_NOT_TRUTH')
      return result('DENY','EVIDENCE_INCOMPLETE_OR_UNVERIFIED');
    verified.push(v);
  }
  const first=verified[0],ids=new Map(),roots=new Map();
  for(const v of verified){
    if(v.receiptId!==first.receiptId||v.attemptId!==first.attemptId||
       v.claimId!==first.claimId)
      return result('DENY','CROSS_TURN_OR_CROSS_CLAIM_EVIDENCE');
    if(ids.has(v.sourceId))
      return result('DENY','DUPLICATE_SOURCE_IDENTIFIER');
    ids.set(v.sourceId,v.sourceRootId);
    roots.set(v.sourceRootId,(roots.get(v.sourceRootId)||0)+1);
  }
  return result('OFFLINE_ROOTS_GROUPED_NOT_CORROBORATED','ORIGINS_ARE_UNVERIFIED_ASSERTIONS',{
    exhibitsVerified:verified.length,assertedRootCount:roots.size,
    repeatedRootCount:[...roots.values()].filter(n=>n>1).length,
    rootSizes:Object.freeze([...roots.values()].sort((a,b)=>a-b))
  });
}
