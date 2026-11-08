/**
 * Synthetic-only demonstration. The conversation workbench is NOT in the
 * runtime artifact. It invokes no AI and never produces a model response.
 */
import { createConversation, stepConversation } from '../workbench/conversation.mjs';
const steps=[
  {type:'ACKNOWLEDGE_PREVIEW_NOTICE'},
  {type:'SUBMIT',text:'Synthetic question one'},
  {type:'SUBMIT',text:'Synthetic question two'},
  {type:'REQUEST_TONE',tone:'MONDAY'},
  {type:'CONFIRM_TONE',phrase:'I choose this tone.'},
  {type:'COMPLETE_ACTIVE',receiptId:1},
  {type:'HALT_ALL'}
];
let session=createConversation();
const transcript=[];
for(const event of steps){
  const result=stepConversation(session,event);
  session=result.session;
  transcript.push({
    event:event.type,
    result:result.code,
    mode:session.tone,
    activeReceipt:session.active?.id??null,
    pendingCount:session.pending.length,
    modelCalled:result.modelCalled,
    delivered:result.delivered
  });
}
process.stdout.write(JSON.stringify({kind:'SYNTHETIC_OFFLINE_PRODUCT_FLOW',transcript},null,2)+'\n');
