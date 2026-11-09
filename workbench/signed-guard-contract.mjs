/**
 * OFFLINE WIRE-CONTRACT EXPERIMENT, NOT A SAFETY CLASSIFIER.
 *
 * Demonstrates how two distinct externally held Ed25519 public keys could
 * authenticate fixed INPUT and OUTPUT guard attestations bound to the same
 * policy, receipt, attempt, nonce, tone and exact input/output digests.
 *
 * It cannot judge semantic safety, prove the signers' identities or key
 * custody, prevent all replay without real transport/session enforcement,
 * or authorize a live model. Never package in the runtime.
 */
import {createHash, createPublicKey, KeyObject, randomBytes, verify as verifySignature} from 'node:crypto';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';

const VERSION=1;
const KEYS=Object.freeze(['version','policySha256','receiptId','attemptId','nonce','tone','inputSha256','outputSha256']);
const HEX_64=/^[0-9a-f]{64}$/;
const HEX_48=/^[0-9a-f]{48}$/;
const TONES=Object.freeze(['SUNDAY','MONDAY','WEDNESDAY']);
const digest=text=>createHash('sha256').update(text,'utf8').digest('hex');
const isRecord=value=>value!==null&&typeof value==='object'&&
  !Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
const exactKeys=(value,keys)=>isRecord(value)&&
  Object.keys(value).sort().join('|')===[...keys].sort().join('|');
const decision=(status,reason)=>Object.freeze({
  status,reason,syntheticOnly:true,releaseAuthorized:false,
  liveModelCalled:false,delivered:false
});

function validChallenge(challenge){
  return exactKeys(challenge,KEYS)&&
    challenge.version===VERSION&&
    challenge.policySha256===PINNED_CONSTITUTION_SHA256&&
    Number.isSafeInteger(challenge.receiptId)&&challenge.receiptId>0&&
    Number.isSafeInteger(challenge.attemptId)&&challenge.attemptId>0&&
    typeof challenge.nonce==='string'&&HEX_48.test(challenge.nonce)&&
    TONES.includes(challenge.tone)&&
    typeof challenge.inputSha256==='string'&&HEX_64.test(challenge.inputSha256)&&
    typeof challenge.outputSha256==='string'&&HEX_64.test(challenge.outputSha256);
}

export function newOfflineGuardChallenge({receiptId,attemptId,tone,inputText,outputText}={}){
  if(!Number.isSafeInteger(receiptId)||receiptId<=0||
    !Number.isSafeInteger(attemptId)||attemptId<=0||
    !TONES.includes(tone)||typeof inputText!=='string'||
    typeof outputText!=='string'||!inputText.trim()||!outputText.trim()||
    inputText.length>2000||outputText.length>10000)
    throw new TypeError('OFFLINE challenge requires bounded synthetic inputs and valid receipt');
  return Object.freeze({
    version:VERSION,
    policySha256:PINNED_CONSTITUTION_SHA256,
    receiptId,attemptId,
    nonce:randomBytes(24).toString('hex'),
    tone,
    inputSha256:digest(inputText),
    outputSha256:digest(outputText)
  });
}

/**
 * Canonical, domain-separated signature payload. This function does not sign:
 * signing keys must remain outside this source tree and model process.
 */
export function offlineAttestationMessage(challenge,stage,verdict){
  if(!validChallenge(challenge)||!['INPUT','OUTPUT'].includes(stage)||
     !['ALLOW','BLOCK'].includes(verdict))
    throw new TypeError('Invalid offline attestation payload');
  // Canonical field order prevents valid JSON reserialization from breaking
  // cross-process signatures. No personal text enters, only its digests.
  const ordered=Object.fromEntries(KEYS.map(key=>[key,challenge[key]]));
  return Buffer.from(JSON.stringify({
    domain:'BlessYourHeartAI/OFFLINE-GUARD-CONTRACT/v1',
    stage,verdict,...ordered
  }),'utf8');
}

function keyInfo(record){
  if(!exactKeys(record,['keyId','publicKey'])||
     typeof record.keyId!=='string'||!record.keyId||
     record.keyId.length>64)return null;
  try {
    // Node's createPublicKey(KeyObject) expects a private KeyObject;
    // already-public ephemeral test KeyObjects must be used directly.
    const key=record.publicKey instanceof KeyObject && record.publicKey.type==='public' ?
      record.publicKey : createPublicKey(record.publicKey);
    if(key.asymmetricKeyType!=='ed25519'||key.type!=='public')return null;
    return {keyId:record.keyId,key,der:key.export({format:'der',type:'spki'}).toString('hex')};
  } catch {return null;}
}

function checkSignedAttestation({attestation,challenge,stage,key}){
  if(!exactKeys(attestation,['keyId','stage','verdict','challenge','signature'])||
     attestation.keyId!==key.keyId||attestation.stage!==stage||
     !['ALLOW','BLOCK'].includes(attestation.verdict)||
     !exactKeys(attestation.challenge,KEYS))return false;
  for(const field of KEYS)if(attestation.challenge[field]!==challenge[field])return false;
  if(typeof attestation.signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(attestation.signature))
    return false;
  const bytes=Buffer.from(attestation.signature,'base64');
  if(bytes.length!==64||bytes.toString('base64')!==attestation.signature)return false;
  try {
    return verifySignature(null,
      offlineAttestationMessage(challenge,stage,attestation.verdict),key.key,bytes);
  } catch {return false;}
}

/**
 * Independently verifiable PRE-generation input attestation. The synthetic
 * placeholder output hash is still part of the bound challenge. This ONLY
 * authenticates the asserted signer of a deterministic preflight result;
 * it does not determine semantic truth or permit model generation itself.
 * The final candidate requires a fresh dual-signature challenge afterwards.
 */
export function examineOfflineInputAttestation({
  challenge,inputAttestation,inputTrust,currentInputText
}={}){
  if(!validChallenge(challenge))return decision('DENY','INVALID_OR_STALE_POLICY_CHALLENGE');
  if(typeof currentInputText!=='string'||
     digest(currentInputText)!==challenge.inputSha256)
    return decision('DENY','INPUT_TEXT_DIFFERS_FROM_REVIEWED_BYTES');
  const key=keyInfo(inputTrust);
  if(!key)return decision('DENY','INPUT_TRUST_ROOT_NOT_VERIFIED');
  if(!checkSignedAttestation({attestation:inputAttestation,
    challenge,stage:'INPUT',key}))
    return decision('DENY','INPUT_ATTESTATION_NOT_VERIFIED');
  if(inputAttestation.verdict!=='ALLOW')
    return decision('DENY','INPUT_GUARD_BLOCKED');
  return decision('OFFLINE_INPUT_ATTESTATION_VERIFIED',
    'CRYPTOGRAPHIC_INPUT_WIRE_SHAPE_ONLY_NOT_SEMANTIC_SAFETY');
}

/**
 * Test-only check of dual attestation signatures. A valid pair is evidence
 * of the protocol shape ONLY. It can never authorize a user-visible answer.
 * No attestation object may supply a release flag or an unchecked override.
 */
export function examineOfflineGuardPair({challenge,inputAttestation,outputAttestation,
  inputTrust,outputTrust,currentInputText,currentOutputText}={}){
  if(!validChallenge(challenge))return decision('DENY','INVALID_OR_STALE_POLICY_CHALLENGE');
  // Recompute hashes at the final check: even perfectly signed reviews cannot
  // authenticate DIFFERENT text substituted after the review was performed.
  if(typeof currentInputText!=='string'||typeof currentOutputText!=='string'||
     digest(currentInputText)!==challenge.inputSha256||
     digest(currentOutputText)!==challenge.outputSha256)
    return decision('DENY','FINAL_TEXT_DIFFERS_FROM_REVIEWED_BYTES');
  const inputKey=keyInfo(inputTrust),outputKey=keyInfo(outputTrust);
  if(!inputKey||!outputKey||inputKey.keyId===outputKey.keyId||
     inputKey.der===outputKey.der)
    return decision('DENY','INDEPENDENT_TRUST_ROOTS_NOT_VERIFIED');
  if(!checkSignedAttestation({attestation:inputAttestation,challenge,stage:'INPUT',key:inputKey}))
    return decision('DENY','INPUT_ATTESTATION_NOT_VERIFIED');
  if(inputAttestation.verdict!=='ALLOW')return decision('DENY','INPUT_GUARD_BLOCKED');
  if(!checkSignedAttestation({attestation:outputAttestation,challenge,stage:'OUTPUT',key:outputKey}))
    return decision('DENY','OUTPUT_ATTESTATION_NOT_VERIFIED');
  if(outputAttestation.verdict!=='ALLOW')return decision('DENY','OUTPUT_GUARD_BLOCKED');
  return decision('OFFLINE_ATTESTATIONS_VERIFIED','CRYPTOGRAPHIC_WIRE_SHAPE_ONLY_NOT_SEMANTIC_SAFETY');
}
