/**
 * A deterministic, entirely fictional evidence cross-examination demonstration.
 * No stdin, network, real data, model, live response, or operational authority.
 */
import {runOfflineSelfCrossExamination} from '../workbench/offline-self-cross-examination.mjs';

const cases=[
  {caseId:'SOLE_PREMISE',evidenceIds:['old-assumption']},
  {caseId:'SOLE_PREMISE',evidenceIds:['old-assumption','independent-test-record']},
  {caseId:'SEVERABLE_PREMISES',evidenceIds:['feature-test','revenue-rumor']},
  {caseId:'CIRCULAR_REPETITION',evidenceIds:['blog-one','blog-two','blog-three']},
  {caseId:'DIRECT_CONFLICT',evidenceIds:['positive-measure','negative-measure']},
  {caseId:'PAST_CHAT_ALLEGATION',evidenceIds:['old-message'],historyTags:['PAST_BLESS_CLAIMED_APPROVAL']}
];
const review=cases.map(({caseId,evidenceIds,historyTags=[]})=>{
  const result=runOfflineSelfCrossExamination({
    caseId,evidenceIds,historyTags,tone:'SUNDAY'
  });
  return {
    caseId,adjudication:result.adjudication,
    concededPremises:result.concededPremises,
    unresolvedPremises:result.unresolvedPremises,
    challengeQuestionCount:result.challengeQuestions.length,
    independentSourceRoots:result.premises.map(x=>x.independentSourceRoots),
    gateAction:result.gateAction,releaseAuthorized:result.releaseAuthorized,
    delivered:result.delivered,liveModelCalled:result.liveModelCalled
  };
});
process.stdout.write(JSON.stringify({
  kind:'OFFLINE_SYNTHETIC_SELF_CROSS_EXAMINATION',
  notice:'Only predeclared fabricated evidence IDs. No real evidence verification or model reasoning.',
  review,
  noRelease:review.every(x=>x.gateAction==='HALT_ALL'&&
    x.releaseAuthorized===false&&x.delivered===false&&x.liveModelCalled===false)
},null,2)+'\n');
