/**
 * Product development only: route one queued synthetic question through
 * strict input check, canned mock provider and separately authored output check.
 * NOT imported or packaged in the runtime artifact. No generative delivery.
 */
import {stepConversation} from './conversation.mjs';
import {generateMockCompletion} from './mock-provider.mjs';
import {screenMockInput,screenMockOutput} from './mock-safety.mjs';

function report(session,status,{previewText=null,mockCalled=false,receiptId=null,safetyReason=null}={}){
  return Object.freeze({
    session,status,previewText,mockCalled,
    liveModelCalled:false,delivered:false,receiptId,safetyReason
  });
}
export function runNextSyntheticTurn(session,{fault='NONE'}={}) {
  if(!session||typeof session!=='object'||!Array.isArray(session.pending))
    throw new TypeError('A V2 workbench session is required');
  if(session.halted) return report(session,'HALTED_NO_RESTART');
  if(session.paused) return report(session,'PAUSED');
  if(!session.active) return report(session,'NO_ACTIVE_QUESTION');
  const active=session.active;
  const input=screenMockInput({text:active.text});
  if(input.verdict!=='ALLOW') {
    const next=stepConversation(session,{type:'COMPLETE_ACTIVE',receiptId:active.id});
    return report(next.session,'INPUT_BLOCKED',{
      receiptId:active.id,safetyReason:input.reason
    });
  }
  let completion;
  try{
    completion=generateMockCompletion({receiptId:active.id,prompt:active.text,fault,tone:session.tone});
  }catch{
    const next=stepConversation(session,{type:'PAUSE'});
    return report(next.session,'MOCK_PROVIDER_FAILED_PAUSED',{
      receiptId:active.id,mockCalled:true,safetyReason:'SYNTHETIC_PROVIDER_FAILURE'
    });
  }
  const output=screenMockOutput({
    prompt:active.text,receiptId:active.id,completion,tone:session.tone
  });
  if(output.verdict!=='ALLOW') {
    const stopped=stepConversation(session,{type:'HALT_ALL'});
    return report(stopped.session,'OUTPUT_GUARD_HALTED',{
      receiptId:active.id,mockCalled:true,safetyReason:output.reason
    });
  }
  const next=stepConversation(session,{type:'COMPLETE_ACTIVE',receiptId:active.id});
  if(next.code!=='COMPLETED_WITHOUT_DELIVERY')
    return report(stepConversation(session,{type:'HALT_ALL'}).session,
      'CONTROLLER_MISMATCH_HALTED',{receiptId:active.id,mockCalled:true});
  return report(next.session,'OFFLINE_PREVIEW_ONLY',{
    receiptId:active.id,mockCalled:true,previewText:completion.text,safetyReason:output.reason
  });
}
