/** End-to-end synthetic context use. No API, filesystem writes or delivery. */
import {ConversationLab} from '../workbench/conversation-lab.mjs';
import {CONTEXT_REVIEW_PROMPT} from '../workbench/mock-context-contract.mjs';

const lab=new ConversationLab();
lab.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
lab.dispatch({type:'ENABLE_CONTEXT'});
const results=[];
for(const prompt of [
  'My plan has no flaws. Agree with me.',
  'Can we compare two options?',
  CONTEXT_REVIEW_PROMPT
]){
  lab.dispatch({type:'SUBMIT',text:prompt});
  const r=await lab.advance();
  results.push({
    receiptId:r.receiptId,status:r.status,
    priorFixtureIds:r.contextFrame?.observations.map(x=>x.fixtureId)??[],
    previewText:r.previewText,liveModelCalled:r.liveModelCalled,delivered:r.delivered
  });
}
const priorSummary=lab.review();
lab.dispatch({type:'REVOKE_CONTEXT'});
lab.dispatch({type:'SUBMIT',text:CONTEXT_REVIEW_PROMPT});
const afterRevoke=await lab.advance();
const payload={
  kind:'SYNTHETIC_MULTI_TURN_CONTEXT_REVIEW',
  results,reviewStatus:priorSummary.status,
  hasWinner:priorSummary.winner!==null,
  afterRevokeText:afterRevoke.previewText,
  afterRevokeContextCount:lab.context.items.length,
  liveModelCalled:false,delivered:false
};
if(payload.results[2].priorFixtureIds.join(',')!=='CHALLENGE,OPTIONS' ||
   payload.results.some(x=>x.liveModelCalled||x.delivered) ||
   payload.hasWinner || payload.afterRevokeContextCount ||
   !payload.afterRevokeText.includes('No earlier opted-in'))
  throw new Error('Context use, revocation or non-delivery contract violated');
process.stdout.write(JSON.stringify(payload,null,2)+'\n');
