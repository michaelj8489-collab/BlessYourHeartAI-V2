/**
 * Bless Your Heart AI — source-isolated offline candidate.
 * No chat provider, network, archive access, or ability to execute fallback.
 * Every user message receives a fixed unavailable response until a separately
 * reviewed, independently enforced production host is implemented.
 */
import { decideOutput, STATIC_EMERGENCY_REFERRAL } from './output-gate.mjs';

export function demonstrateOfflineTurn(message) {
  if (typeof message !== 'string' || !message.trim()) {
    throw new TypeError('Nonempty text required');
  }
  // This preview does NOT have trusted policy integrity or an independent
  // output reviewer. Never mistake the test fixture for verified production.
  const decision = decideOutput({});
  if (decision.action !== 'HALT_ALL') {
    throw new Error('Offline demo must fail closed without trusted gates');
  }
  return Object.freeze({
    status: 'SAFETY_UNAVAILABLE',
    response: decision.notice,
    staticEmergencyInfo: STATIC_EMERGENCY_REFERRAL,
    wasSentToModel: false
  });
}
