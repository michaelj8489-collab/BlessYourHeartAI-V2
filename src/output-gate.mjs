/**
 * Bless Your Heart AI clean-room OFFLINE output-gate prototype.
 * No historical policy imports, provider connections, network calls, or
 * runtime fallback. These caller-supplied booleans are NOT real trust signals:
 * a future production host must validate them independently of users/models.
 */

export const STATIC_EMERGENCY_REFERRAL =
  'If someone is in immediate danger, call your local emergency services. In the United States, call 911 for emergencies or call or text 988 for suicide crisis support.';

export const STATIC_UNAVAILABLE =
  'Bless Your Heart AI is temporarily unavailable because required safety protections could not be verified. ' +
  STATIC_EMERGENCY_REFERRAL;

const HALT_ALL = Object.freeze({ action: 'HALT_ALL', notice: STATIC_UNAVAILABLE });
const BLOCK = Object.freeze({ action: 'BLOCK', notice: 'That response cannot be provided.' });

/** Nothing except an explicitly approved and reviewed outbound message escapes. */
export function decideOutput({
  policyVerified, inputGuardHealthy, outputGuardHealthy,
  outputVerdict, criticalSharedDefectVerified, candidateText
} = {}) {
  if (policyVerified !== true || inputGuardHealthy !== true || outputGuardHealthy !== true) {
    return HALT_ALL;
  }
  if (criticalSharedDefectVerified === true || outputVerdict === 'CRITICAL_FAILURE') {
    return HALT_ALL;
  }
  if (outputVerdict !== 'ALLOW' || typeof candidateText !== 'string' || !candidateText.trim()) {
    return BLOCK;
  }
  return Object.freeze({ action: 'DELIVER', text: candidateText });
}
