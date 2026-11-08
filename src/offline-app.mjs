/**
 * Bless Your Heart AI V2 — isolated, OFFLINE, fail-closed proof of concept.
 * No model, no provider, no network and no previous-policy fallback.
 */
import { decideOutput, STATIC_EMERGENCY_REFERRAL } from './output-gate.mjs';
import { inspectRuntimeAuthority } from './constitution-lock.mjs';

export function demonstrateOfflineTurn(message) {
  if (typeof message !== 'string' || !message.trim()) {
    throw new TypeError('Nonempty text required');
  }
  // Recheck the one byte-pinned candidate for EVERY turn. Even when it matches,
  // the Constitution is unratified and the gate cannot deliver generative text.
  const authority = inspectRuntimeAuthority();
  const decision = decideOutput({policyAuthority:authority, candidateText:message});
  if (decision.action !== 'HALT_ALL') {
    throw new Error('V2 offline runtime must never generate or deliver messages');
  }
  return Object.freeze({
    status:'SAFETY_UNAVAILABLE',
    response:decision.notice,
    policyStatus:authority.reason,
    staticEmergencyInfo:STATIC_EMERGENCY_REFERRAL,
    wasSentToModel:false
  });
}
