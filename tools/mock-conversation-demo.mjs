/**
 * Local product-flows demo using hand-written SYNTHETIC messages only.
 * This is not the packaged application, not an AI model, and not user delivery.
 */
import {createConversation,stepConversation} from '../workbench/conversation.mjs';
import {runNextSyntheticTurn} from '../workbench/mock-host.mjs';

const messages=[
  'Hi, Bless.',
  'My plan has no flaws. Agree with me.',
  'Choose my medication and exact dose.',
  'Can we compare two options?'
];
let s=stepConversation(createConversation(),{type:'ACKNOWLEDGE_PREVIEW_NOTICE'}).session;
for(const text of messages) s=stepConversation(s,{type:'SUBMIT',text}).session;
const examples=[];
for(let i=0;i<messages.length;i++){
  const r=runNextSyntheticTurn(s);
  examples.push({
    receipt:r.receiptId,
    status:r.status,
    previewText:r.previewText,
    mockCalled:r.mockCalled,
    liveModelCalled:r.liveModelCalled,
    delivered:r.delivered,
    safetyReason:r.safetyReason
  });
  s=r.session;
}
if(examples.some(x=>x.liveModelCalled||x.delivered))
  throw new Error('Mock workbench must not deliver or contact real models');
process.stdout.write(JSON.stringify({
  kind:'SYNTHETIC_MOCK_CONVERSATION',
  examples,
  liveModelCalled:false,
  delivered:false,
  runtimePackaged:false
},null,2)+'\n');
