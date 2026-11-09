/**
 * Offline-only simulated two-person beta readiness planning demonstration.
 * Never accesses an email account, name, user, provider, app or live service.
 */
import {BETA_GATE_IDS,examineOfflineBetaPreflight}
  from '../workbench/offline-beta-preflight.mjs';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
const claims=BETA_GATE_IDS.map(gateId=>({
  gateId,claimedStatus:'CLAIMED_COMPLETE',mockReference:'mock-demo-'+gateId.toLowerCase()
}));
const r=examineOfflineBetaPreflight({
  policySha256:PINNED_CONSTITUTION_SHA256,requestedStage:'INVITED_BETA',
  cohortSize:2,evidenceClaims:claims
});
process.stdout.write(JSON.stringify({
  kind:'SYNTHETIC_OFFLINE_BETA_READINESS_DEMO',
  notice:'Two hypothetical interest slots, no identifiable names, contacts or invitations.',
  gatesTotal:r.gates.length,openGates:r.openReleaseGates,
  selfClaims:r.examinedMockClaims.length,
  verifiedProofs:r.independentlyVerifiedGateProofs,
  status:r.status,decision:r.decision,invitationAuthorized:r.invitedBetaAuthorized,
  createdInvitations:0,modelCalls:0,voiceCalls:0,liveUsers:0,
  gateAction:r.gateAction
},null,2)+'\n');
