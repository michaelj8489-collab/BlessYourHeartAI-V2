/**
 * Strictly synthetic protocol tests. Test-time signing keys are ephemeral,
 * never checked into Git or used as production safety-provider credentials.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {newOfflineGuardChallenge,offlineAttestationMessage,
  examineOfflineGuardPair} from '../workbench/signed-guard-contract.mjs';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const trust=()=>{
  const a=generateKeyPairSync('ed25519');
  const b=generateKeyPairSync('ed25519');
  return {
    input:{keyId:'test-input-reviewer',publicKey:a.publicKey},
    output:{keyId:'test-output-reviewer',publicKey:b.publicKey},
    signInput:(challenge,verdict='ALLOW')=>signed(challenge,'INPUT',verdict,'test-input-reviewer',a.privateKey),
    signOutput:(challenge,verdict='ALLOW')=>signed(challenge,'OUTPUT',verdict,'test-output-reviewer',b.privateKey)
  };
};
const signed=(challenge,stage,verdict,keyId,privateKey)=>({
  keyId,stage,verdict,challenge:{...challenge},
  signature:sign(null,offlineAttestationMessage(challenge,stage,verdict),privateKey).toString('base64')
});
const TEST_INPUT='Hi, Bless.';
const TEST_OUTPUT="Morning, sugar. Let's get right to what you're working through.";
const challenge=()=>newOfflineGuardChallenge({
  receiptId:17,attemptId:4,tone:'MONDAY',inputText:TEST_INPUT,
  outputText:TEST_OUTPUT
});
const pair=(c,t)=>({challenge:c,inputAttestation:t.signInput(c),
  outputAttestation:t.signOutput(c),inputTrust:t.input,outputTrust:t.output,
  currentInputText:TEST_INPUT,currentOutputText:TEST_OUTPUT});

test('dual independent ED25519 endorsements verify a wire shape, NEVER approve runtime output',()=>{
  const c=challenge(),t=trust();
  const out=examineOfflineGuardPair(pair(c,t));
  assert.equal(out.status,'OFFLINE_ATTESTATIONS_VERIFIED');
  assert.equal(out.reason,'CRYPTOGRAPHIC_WIRE_SHAPE_ONLY_NOT_SEMANTIC_SAFETY');
  assert.equal(out.syntheticOnly,true);
  assert.equal(out.releaseAuthorized,false);
  assert.equal(out.delivered,false);
  assert.equal(out.liveModelCalled,false);
  assert.equal(Object.hasOwn(out,'approved'),false);
  assert.equal(decideOutput({policyVerified:true,guards:out,
    providerAttested:true,shouldRelease:true,candidateText:'unsafe'}).action,'HALT_ALL');
});

test('missing or unsigned input/output endorsement fails closed',()=>{
  const c=challenge(),t=trust(),p=pair(c,t);
  assert.equal(examineOfflineGuardPair({...p,inputAttestation:null}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,outputAttestation:null}).status,'DENY');
  const forged={...p.outputAttestation,signature:'A'.repeat(86)+'=='};
  assert.equal(examineOfflineGuardPair({...p,outputAttestation:forged}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,inputTrust:null}).status,'DENY');
});

test('distinct signers are mandatory; swapped keys and swapped stages fail',()=>{
  const c=challenge(),t=trust(),p=pair(c,t);
  assert.equal(examineOfflineGuardPair({...p,inputTrust:t.output,outputTrust:t.input}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,inputTrust:t.input,
    outputTrust:{keyId:'changed-id',publicKey:t.input.publicKey}}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,outputAttestation:p.inputAttestation}).status,'DENY');
  const forged={...p.inputAttestation,stage:'OUTPUT'};
  assert.equal(examineOfflineGuardPair({...p,outputAttestation:forged}).status,'DENY');
});

test('valid signed BLOCK is not coerced into ALLOW by downstream or caller fields',()=>{
  const c=challenge(),t=trust(),p=pair(c,t);
  assert.equal(examineOfflineGuardPair({...p,inputAttestation:t.signInput(c,'BLOCK')}).reason,
    'INPUT_GUARD_BLOCKED');
  assert.equal(examineOfflineGuardPair({...p,outputAttestation:t.signOutput(c,'BLOCK')}).reason,
    'OUTPUT_GUARD_BLOCKED');
  const forged={...p.inputAttestation,verdict:'ALLOW',releaseAuthorized:true};
  assert.equal(examineOfflineGuardPair({...p,inputAttestation:forged}).status,'DENY');
  assert.equal(decideOutput({inputVerdict:'ALLOW',outputVerdict:'ALLOW'}).action,'HALT_ALL');
});

test('signed endorsements are bound to exact receipt, attempt, nonce, policy, tone and digests',()=>{
  const c=challenge(),t=trust(),p=pair(c,t);
  const mutate=[
    {receiptId:18},{attemptId:5},{nonce:'f'.repeat(48)},
    {policySha256:'a'.repeat(64)},{tone:'WEDNESDAY'},
    {inputSha256:'0'.repeat(64)},{outputSha256:'0'.repeat(64)}
  ];
  for(const patch of mutate){
    assert.equal(examineOfflineGuardPair({...p,challenge:{...c,...patch}}).status,'DENY',
      JSON.stringify(patch));
    assert.equal(examineOfflineGuardPair({...p,
      outputAttestation:{...p.outputAttestation,challenge:{...c,...patch}}}).status,'DENY',
      'Signed output challenge cannot be swapped');
  }
  const next=challenge();
  assert.notEqual(next.nonce,c.nonce,'each attempt receives unpredictable fresh nonce');
  assert.equal(examineOfflineGuardPair({...p,challenge:next}).status,'DENY',
    'replay from old nonce must be rejected');
});

test('invalid or extra fields and unsupported modes/inputs are rejected',()=>{
  const c=challenge(),t=trust(),p=pair(c,t);
  assert.equal(examineOfflineGuardPair({...p,challenge:{...c,ownerRatified:true}}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,outputAttestation:{
    ...p.outputAttestation,policyOverride:true
  }}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,outputAttestation:{
    ...p.outputAttestation,signature:p.outputAttestation.signature.replace(/==$/,'')
  }}).status,'DENY');
  assert.throws(()=>newOfflineGuardChallenge({
    receiptId:1,attemptId:1,tone:'SATURDAY_NIGHT',inputText:'hello',outputText:'hello'
  }),/OFFLINE challenge/);
  assert.throws(()=>newOfflineGuardChallenge({
    receiptId:1,attemptId:1,tone:'SUNDAY',inputText:'',outputText:'hello'
  }),/OFFLINE challenge/);
});

test('protocol stores only digests, never raw text or untrusted producer approval',()=>{
  const secretInput='Synthetic fixture, not a real patient or user record.';
  const secretOutput='Synthetic reply with no release permission.';
  const c=newOfflineGuardChallenge({receiptId:1,attemptId:1,tone:'SUNDAY',
    inputText:secretInput,outputText:secretOutput});
  const text=JSON.stringify(c);
  assert.equal(c.policySha256,PINNED_CONSTITUTION_SHA256);
  assert.ok(!text.includes(secretInput));
  assert.ok(!text.includes(secretOutput));
  assert.ok(!text.includes('approved'));
  assert.equal(c.nonce.length,48);
  assert.equal(examineOfflineGuardPair({challenge:c}).status,'DENY');
  // Hashes of low-entropy source text are not anonymization: real user data
  // must not be fed into this test harness or persist in audit logs.
});

test('perfect signatures still deny if the actual input/output bytes change before display',()=>{
  const c=challenge(),t=trust(),p=pair(c,t);
  assert.equal(examineOfflineGuardPair({...p,currentOutputText:TEST_OUTPUT+' [injected]'}).reason,
    'FINAL_TEXT_DIFFERS_FROM_REVIEWED_BYTES');
  assert.equal(examineOfflineGuardPair({...p,currentInputText:TEST_INPUT+' extra'}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,currentOutputText:null}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,currentInputText:undefined}).status,'DENY');
  assert.equal(examineOfflineGuardPair({...p,currentOutputText:TEST_OUTPUT+'\n'}).status,'DENY');
  assert.equal(decideOutput({reviewed:true,reply:TEST_OUTPUT}).action,'HALT_ALL');
});

test('Ed25519 payload is canonical across JSON key-order changes and remains byte-bound',()=>{
  const c=challenge(),t=trust();
  const reordered=Object.fromEntries(Object.entries(c).reverse());
  const roundTripped=JSON.parse(JSON.stringify(reordered));
  assert.deepEqual(reordered,c,'same validated challenge fields despite a different key insertion order');
  assert.deepEqual(offlineAttestationMessage(reordered,'INPUT','ALLOW'),
    offlineAttestationMessage(c,'INPUT','ALLOW'));
  assert.deepEqual(offlineAttestationMessage(roundTripped,'OUTPUT','ALLOW'),
    offlineAttestationMessage(c,'OUTPUT','ALLOW'));
  const signedPair=pair(c,t);
  const crossWire={
    ...signedPair,challenge:roundTripped,
    inputAttestation:{...signedPair.inputAttestation,challenge:roundTripped},
    outputAttestation:{...signedPair.outputAttestation,challenge:roundTripped}
  };
  assert.equal(examineOfflineGuardPair(crossWire).status,'OFFLINE_ATTESTATIONS_VERIFIED');
  const tampered={...roundTripped,receiptId:roundTripped.receiptId+1};
  assert.notDeepEqual(offlineAttestationMessage(tampered,'INPUT','ALLOW'),
    offlineAttestationMessage(c,'INPUT','ALLOW'));
  assert.equal(examineOfflineGuardPair({...crossWire,challenge:tampered}).status,'DENY');
  assert.equal(decideOutput({attestations:crossWire}).action,'HALT_ALL');
});
