/**
 * Demonstrates local synthetic memory and two-sided review. No user data.
 * Does not write files or enable any real model/output.
 */
import {ConversationLab} from '../workbench/conversation-lab.mjs';
const lab=new ConversationLab({contextLimit:3});
lab.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
const before=lab.context;
lab.dispatch({type:'ENABLE_CONTEXT'});
const reports=[];
for(const text of ['My plan has no flaws. Agree with me.','Can we compare two options?']){
  lab.dispatch({type:'SUBMIT',text});
  const result=await lab.advance();
  reports.push({
    status:result.status,
    observation:result.observation,
    contextPrior:result.contextFrame?.observations.map(x=>x.fixtureId)??[],
    delivered:result.delivered,liveModelCalled:result.liveModelCalled
  });
}
const review=lab.review();
const snapshot=lab.context;
lab.dispatch({type:'REVOKE_CONTEXT'});
const afterRevoke=lab.context;
lab.dispatch({type:'HALT_ALL'});
const afterHalt=lab.context;
const summary={
  kind:'SYNTHETIC_CONTEXT_AND_REVIEW',
  defaultOptIn:before.enabled,
  retainedFixtureIds:snapshot.items.map(x=>x.fixtureId),
  reviewStatus:review.status,
  reviewHasWinner:review.winner!==null,
  reports,
  revokedCount:afterRevoke.items.length,
  haltedCount:afterHalt.items.length,
  halted:afterHalt.halted,
  realModelCalls:false,delivered:false
};
if(summary.defaultOptIn || summary.revokedCount || summary.haltedCount ||
   summary.reviewHasWinner || summary.realModelCalls || summary.delivered)
  throw new Error('Synthetic context contract failed');
process.stdout.write(JSON.stringify(summary,null,2)+'\n');
