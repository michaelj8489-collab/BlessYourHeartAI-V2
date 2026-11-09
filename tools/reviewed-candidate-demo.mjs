/**
 * BlessYourHeartAI — offline fictional candidate/reviewer demonstration.
 * No freeform input, providers, networking, personal data or runtime delivery.
 */
import {ReviewedCandidateDialogue} from '../workbench/reviewed-candidate-dialogue.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const lab=new ReviewedCandidateDialogue();
const events=[
  {type:'CHOOSE_CASE',caseId:'SOLE_PREMISE'},
  {type:'ADD_EXHIBIT',exhibitId:'old-assumption'}
];
for(const event of events)lab.dispatch(event);
const before=await lab.advance();
lab.dispatch({type:'ADD_EXHIBIT',exhibitId:'independent-test-record'});
const after=await lab.advance();
lab.dispatch({type:'FORGET'});
const forgotten=lab.snapshot;
lab.dispatch({type:'HALT_ALL'});
const halted=lab.snapshot;
const result=Object.freeze({
  kind:'OFFLINE_REVIEWED_CANDIDATE_PRODUCT_DEMO',
  product:'BlessYourHeartAI',
  before:{status:before.status,adjudication:before.adjudication,
    developerPreviewText:before.previewText},
  after:{status:after.status,adjudication:after.adjudication,
    developerPreviewText:after.previewText},
  positionRevised:before.adjudication!==after.adjudication,
  forgottenExhibits:forgotten.exhibitCount,
  halted:halted.halted,
  liveModelCalled:false,delivered:false,releaseAuthorized:false,
  gateAction:decideOutput().action,
  syntheticOnly:true
});
console.log(JSON.stringify(result,null,2));
if(before.status!=='OFFLINE_REVIEWED_CANDIDATE_PREVIEW'||
   after.status!=='OFFLINE_REVIEWED_CANDIDATE_PREVIEW'||
   !result.positionRevised||!result.halted||
   result.forgottenExhibits!==0||result.gateAction!=='HALT_ALL')
  process.exitCode=1;
