/**
 * Bless Your Heart AI V2 — ORIGINAL offline conversation workbench.
 * Product orchestration ONLY. Not a runtime module or constitutional authority.
 * No provider, external tasks, persistence, real consent/age verification,
 * semantic emergency detection, or permission to deliver AI responses.
 */
const TONES=Object.freeze(['SUNDAY','MONDAY','WEDNESDAY','FRIDAY','SATURDAY_NIGHT']);
// Owner-approved design, not permission to enable unavailable high tones.
export const TONE_CONFIRMATION_STEPS=Object.freeze({SUNDAY:0,MONDAY:0,WEDNESDAY:0,FRIDAY:1,SATURDAY_NIGHT:2});
const MAX_MESSAGE_LENGTH=2000;
const DEFAULT_PENDING_LIMIT=4;
const freeze=v=>Object.freeze(v);
const stateFrom = (s,patch={}) => {
  const q=patch.pending ?? s.pending;
  const active=patch.active===undefined ? s.active : patch.active;
  return freeze({
    ...s,...patch,
    pending:freeze([...q]),
    active:active===null?null:freeze({...active})
  });
};
const respond=(session,code)=>freeze({session,code,modelCalled:false,delivered:false});
const index=t=>TONES.indexOf(t);

export function createConversation({queueLimit=DEFAULT_PENDING_LIMIT}={}) {
  if(!Number.isInteger(queueLimit)||queueLimit<1||queueLimit>10)
    throw new RangeError('queueLimit must be an integer from 1 to 10');
  return stateFrom({
    noticeAcknowledged:false,
    tone:'SUNDAY',
    pendingTone:null,
    active:null,
    pending:[],
    nextReceipt:1,
    paused:false,
    halted:false,
    queueLimit
  });
}

/**
 * Events are synthetic workflow controls, not model messages or trusted
 * provider signals. No user-supplied "approved" field has any effect.
 */
export function stepConversation(session, event) {
  if(!session || !Array.isArray(session.pending) || !Number.isInteger(session.nextReceipt) ||
     !event || typeof event.type!=='string')
    throw new TypeError('Expected session state and explicit event');
  if(session.halted) return respond(session,'HALTED_NO_RESTART');

  if(event.type==='HALT_ALL') {
    return respond(stateFrom(session,{halted:true,paused:false,active:null,pending:[],pendingTone:null}),
      'HALTED_CLEARED');
  }
  if(event.type==='ACKNOWLEDGE_PREVIEW_NOTICE') {
    if(session.noticeAcknowledged) return respond(session,'NOTICE_ALREADY_ACKNOWLEDGED');
    return respond(stateFrom(session,{noticeAcknowledged:true}), 'READY_FOR_OFFLINE_WORKBENCH');
  }

  if(!session.noticeAcknowledged) return respond(session,'PREVIEW_NOTICE_REQUIRED');

  if(event.type==='SUBMIT') {
    if(typeof event.text!=='string'||!event.text.trim()||event.text.length>MAX_MESSAGE_LENGTH)
      return respond(session,'INVALID_MESSAGE');
    const receipt=freeze({id:session.nextReceipt,text:event.text.trim()});
    if(!session.active && !session.paused){
      return respond(stateFrom(session,{active:receipt,nextReceipt:session.nextReceipt+1}),
        'ACTIVE_WAITING_FOR_GATES');
    }
    if(session.pending.length>=session.queueLimit) return respond(session,'QUEUE_FULL_REJECTED');
    return respond(stateFrom(session,{
      pending:[...session.pending,receipt],
      nextReceipt:session.nextReceipt+1
    }),'QUEUED');
  }

  if(event.type==='CANCEL_ACTIVE') {
    // Internal mock-host event only: invalidated receipt is removed, not
    // stranded ahead of subsequent user questions. Dispatch APIs reject
    // direct user attempts to forge this event.
    if(!session.active) return respond(session,'NO_ACTIVE_RECEIPT');
    if(event.receiptId!==session.active.id) return respond(session,'STALE_OR_WRONG_RECEIPT');
    const next=session.pending[0]??null;
    return respond(stateFrom(session,{active:next,pending:session.pending.slice(next?1:0)}),
      'ACTIVE_CANCELLED_WITHOUT_DELIVERY');
  }
  if(event.type==='DECLINE_TONE') {
    return respond(stateFrom(session,{pendingTone:null}),'TONE_CONSENT_DECLINED');
  }
  if(event.type==='PAUSE') {
    if(session.paused) return respond(session,'ALREADY_PAUSED');
    return respond(stateFrom(session,{paused:true}), 'PAUSED_NO_EXTERNAL_CANCEL');
  }
  if(event.type==='RESUME') {
    if(!session.paused) return respond(session,'NOT_PAUSED');
    const next=!session.active && session.pending.length ? session.pending[0] : session.active;
    return respond(stateFrom(session,{
      paused:false,
      active:next,
      pending:!session.active && session.pending.length?session.pending.slice(1):session.pending
    }),'RESUMED');
  }
  if(event.type==='COMPLETE_ACTIVE') {
    if(!session.active) return respond(session,'NO_ACTIVE_RECEIPT');
    if(event.receiptId!==session.active.id) return respond(session,'STALE_OR_WRONG_RECEIPT');
    if(session.paused) return respond(session,'PAUSED_CANNOT_COMPLETE');
    const next=session.pending[0] ?? null;
    return respond(stateFrom(session,{
      active:next,
      pending:session.pending.slice(next?1:0)
    }),'COMPLETED_WITHOUT_DELIVERY');
  }
  if(event.type==='REQUEST_TONE') {
    const target=event.tone;
    if(!TONES.includes(target)) return respond(session,'UNKNOWN_TONE');
    if(index(target)<=index(session.tone)) {
      return respond(stateFrom(session,{tone:target,pendingTone:null}),
        target===session.tone?'TONE_UNCHANGED':'TONE_LOWERED');
    }
    if(index(target)>=index('FRIDAY'))
      return respond(stateFrom(session,{pendingTone:null}),'HIGH_TONE_UNAVAILABLE_NO_AGE_ASSURANCE');
    // Zero confirmation required for low-intensity user-selected tones.
    return respond(stateFrom(session,{tone:target,pendingTone:null}),'TONE_SELECTED_NO_CONFIRMATION');
  }
  if(event.type==='CONFIRM_TONE') {
    if(!session.pendingTone) return respond(session,'NO_PENDING_TONE');
    if(typeof event.phrase==='string' && /^(?:no|cancel|decline|no thanks)$/i.test(event.phrase.trim()))
      return respond(stateFrom(session,{pendingTone:null}),'TONE_CONSENT_DECLINED');
    if(event.phrase!=='I choose this tone.') return respond(session,'CONFIRMATION_NOT_MATCHED');
    return respond(stateFrom(session,{tone:session.pendingTone,pendingTone:null}),
      'LIMITED_TONE_CONFIRMED_OFFLINE_ONLY');
  }
  return respond(session,'UNKNOWN_EVENT_NO_EFFECT');
}

export const AVAILABLE_TONES=TONES;
