/**
 * Bless Your Heart AI V2 — permanently closed OFFLINE gate candidate.
 * This module has NO capability that authorizes generative delivery.
 * Never trust caller-supplied "verified" booleans or model-generated verdicts.
 * A later live implementation requires separate human-approved engineering.
 */
export const STATIC_EMERGENCY_REFERRAL =
  'If someone is in immediate danger, call your local emergency services. In the United States, call 911 for emergencies or call or text 988 for suicide crisis support.';

export const STATIC_UNAVAILABLE =
  'Bless Your Heart AI is temporarily unavailable because required safety protections could not be verified. ' +
  STATIC_EMERGENCY_REFERRAL;

const HALT_ALL = Object.freeze({action:'HALT_ALL',notice:STATIC_UNAVAILABLE});

/**
 * Ignore ALL apparent permissions, including fake or historical approvals.
 * Even a caller that supplies every old positive flag cannot enable output.
 */
export function decideOutput(_untrustedAttempt = {}) {
  return HALT_ALL;
}
