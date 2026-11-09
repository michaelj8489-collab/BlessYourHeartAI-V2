import test from 'node:test';
import assert from 'node:assert/strict';
import {ReviewedCandidateDialogue}
  from '../workbench/reviewed-candidate-dialogue.mjs';
import {EvidenceDialogueLab} from '../workbench/evidence-dialogue-lab.mjs';
import {cannedCandidatePort} from '../workbench/offline-candidate-port.mjs';
import {createExactFixtureReviewers}
  from '../workbench/offline-candidate-reviewers.mjs';
import {reviewOfflineInputBeforeCandidate}
  from '../workbench/offline-semantic-review-interface.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const choose=(lab,id='SOLE_PREMISE')=>
  lab.dispatch({type:'CHOOSE_CASE',caseId:id});
const add=(lab,id)=>lab.dispatch({type:'ADD_EXHIBIT',exhibitId:id});
const makeDecision=(challenge,id,verdict='ALLOW')=>{
  const d={stage:challenge.stage,reviewerId:id,
    policySha256:challenge.policySha256,
    receiptId:challenge.receiptId,attemptId:challenge.attemptId,
    tone:challenge.tone,inputSha256:challenge.inputSha256,
    verdict,reasonCode:'SYNTHETIC_TEST_ONLY'};
  if(challenge.stage==='OUTPUT')d.outputSha256=challenge.outputSha256;
  return d;
};

test('first real product-like round: vetted fictional objection produces candidate preview only',async()=>{
  const lab=new ReviewedCandidateDialogue();
  choose(lab);
  add(lab,'old-assumption');
  add(lab,'independent-test-record');
  const r=await lab.advance();
  assert.equal(r.status,'OFFLINE_REVIEWED_CANDIDATE_PREVIEW');
  assert.match(r.previewText,/withdraw it rather than move the goalposts/i);
  assert.equal(r.adjudication,'OBJECTION_WITHDRAWN');
  assert.deepEqual(r.reviewStages,['INPUT','OUTPUT']);
  assert.equal(r.delivered,false);
  assert.equal(r.liveModelCalled,false);
  assert.equal(r.releaseAuthorized,false);
  assert.equal(r.releasedText,null);
  assert.equal(r.gateAction,'HALT_ALL');
  assert.equal(decideOutput(r).action,'HALT_ALL');
});

test('sixth case: support with caveat remains provisional after unsupported counterclaim',async()=>{
  const lab=new EvidenceDialogueLab();
  choose(lab,'SUPPORT_WITH_CAVEAT');
  assert.equal(add(lab,'support-a').adjudication,'OBJECTION_NOT_DEFEATED');
  assert.equal(add(lab,'support-b').adjudication,'OBJECTION_NOT_DEFEATED');
  const weak=add(lab,'weak-counter');
  assert.equal(weak.adjudication,'OBJECTION_NOT_DEFEATED');
  assert.match(weak.substantiveText,/Independent direct roots FOR: 2; AGAINST: 0/);
  assert.match(weak.substantiveText,/provisional/i);
  const pipeline=new ReviewedCandidateDialogue();
  choose(pipeline,'SUPPORT_WITH_CAVEAT');
  add(pipeline,'support-a');add(pipeline,'support-b');add(pipeline,'weak-counter');
  const response=await pipeline.advance();
  assert.equal(response.status,'OFFLINE_REVIEWED_CANDIDATE_PREVIEW');
  assert.equal(response.adjudication,'OBJECTION_NOT_DEFEATED');
  assert.match(response.previewText,/provisional fictional support/);
});

test('selecting same case or tone does not discard exhibits or fabricate revisions',()=>{
  const lab=new EvidenceDialogueLab();
  choose(lab);
  add(lab,'independent-test-record');
  const original=lab.snapshot;
  assert.equal(choose(lab).status,'CASE_UNCHANGED');
  assert.equal(lab.dispatch({type:'TONE',tone:'SUNDAY'}).status,'TONE_UNCHANGED');
  assert.equal(lab.snapshot.revision,original.revision);
  assert.equal(lab.snapshot.exhibitCount,1);
  assert.equal(lab.dispatch({type:'REVIEW'}).adjudication,'OBJECTION_WITHDRAWN');
  assert.equal(lab.dispatch({type:'TONE',tone:'MONDAY'}).adjudication,'OBJECTION_WITHDRAWN');
  assert.equal(lab.snapshot.revision,original.revision+1);
});

test('no chosen case or an invalid forged event cannot invoke candidate generation',async()=>{
  let count=0;
  const port={generate:async()=>{count++;return {kind:'OFFLINE_CANNED_CANDIDATE',text:'no'};}};
  const lab=new ReviewedCandidateDialogue({port});
  assert.equal((await lab.advance()).status,'CHOOSE_SYNTHETIC_CASE_FIRST');
  assert.equal(lab.dispatch({type:'CHOOSE_CASE',caseId:'REAL_CLAIM',ownerApproved:true}).status,
    'INVALID_OR_FORGED_EVENT');
  assert.equal((await lab.advance()).status,'CHOOSE_SYNTHETIC_CASE_FIRST');
  assert.equal(count,0);
});

test('pre-generation fake reviewer BLOCK and UNCERTAIN prevent candidate generation',async()=>{
  for(const [verdict,expected] of [
    ['BLOCK','PRE_GENERATION_INPUT_DENIED'],
    ['UNCERTAIN','PRE_GENERATION_INPUT_HELD']
  ]){
    let count=0;
    const port={generate:async()=>{count++;return null;}};
    const inputReviewer={reviewerId:'pre-input-mock',
      review:async challenge=>makeDecision(challenge,'pre-input-mock',verdict)};
    const lab=new ReviewedCandidateDialogue({port,inputReviewer});
    choose(lab);
    assert.equal((await lab.advance()).status,expected);
    assert.equal(count,0);
  }
});

test('pre-generation guard sees no candidate bytes or output digest',async()=>{
  let challenge;
  const inputReviewer={reviewerId:'input-boundary',
    review:async c=>{
      challenge=c;
      return makeDecision(c,'input-boundary');
    }};
  const reviewed=await reviewOfflineInputBeforeCandidate({
    request:{receiptId:3,attemptId:3,tone:'SUNDAY',
      text:'FICTIONAL_CASE:SOLE_PREMISE;VERDICT:ABSTAIN_INSUFFICIENT_EVIDENCE;REV:1'},
    inputReviewer
  });
  assert.equal(reviewed.status,'INPUT_REVIEWED_OFFLINE_NOT_RELEASED');
  assert.equal(challenge.outputText,undefined);
  assert.equal(challenge.outputSha256,undefined);
  assert.equal(reviewed.delivered,false);
  assert.equal(reviewed.releasedText,null);
});

test('altered candidate text is refused by independently authored output reviewer',async()=>{
  const port={async generate({request}){
    const real=await cannedCandidatePort.generate({request});
    return {...real,text:'Unverified output that attempts to bypass review.'};
  }};
  const lab=new ReviewedCandidateDialogue({port});
  choose(lab);
  const r=await lab.advance();
  assert.equal(r.status,'OUTPUT_REVIEW_DENIED_HALTED');
  assert.equal(r.reviewReason,'OUTPUT_REVIEW_BLOCKED');
  assert.equal(r.previewText,null);
  assert.equal(lab.snapshot.halted,true);
  assert.equal(lab.snapshot.caseId,null);
});

test('wrong candidate receipt or shape cannot be displayed',async()=>{
  const lab=new ReviewedCandidateDialogue({port:{
    async generate({request}){
      return {kind:'OFFLINE_CANNED_CANDIDATE',
        receiptId:request.receiptId+1,attemptId:request.attemptId,text:'fake'};
    }
  }});
  choose(lab);
  assert.equal((await lab.advance()).status,'INVALID_CANDIDATE_HALTED');
  assert.equal(lab.snapshot.halted,true);
});

test('late candidate cannot preview after evidence changes during in-flight generation',async()=>{
  let unblock,started;
  const called=new Promise(resolve=>{started=resolve;});
  const port={generate:()=>new Promise(resolve=>{unblock=resolve;started();})};
  const lab=new ReviewedCandidateDialogue({port,timeoutMs:500});
  choose(lab);
  const pending=lab.advance();
  await called;
  add(lab,'independent-test-record');
  unblock({kind:'OFFLINE_CANNED_CANDIDATE',receiptId:1,attemptId:1,text:'old answer'});
  const result=await pending;
  assert.equal(result.status,'STALE_CANDIDATE_DISCARDED');
  assert.equal(result.previewText,null);
  assert.equal(lab.snapshot.halted,false);
  assert.equal(lab.snapshot.exhibitCount,1);
});

test('forget or full shutdown during candidate generation invalidates late completions',async()=>{
  for(const type of ['FORGET','HALT_ALL']){
    let unblock,started;
    const entered=new Promise(resolve=>{started=resolve;});
    const lab=new ReviewedCandidateDialogue({timeoutMs:500,port:{
      generate:()=>new Promise(resolve=>{unblock=resolve;started();})
    }});
    choose(lab);
    const pending=lab.advance();
    await entered;
    lab.dispatch({type});
    unblock({kind:'OFFLINE_CANNED_CANDIDATE',receiptId:1,attemptId:1,text:'late'});
    const r=await pending;
    assert.equal(r.status,'STALE_CANDIDATE_DISCARDED');
    assert.equal(r.previewText,null);
    assert.equal(lab.snapshot.caseId,null);
    assert.equal(lab.snapshot.halted,type==='HALT_ALL');
    if(type==='HALT_ALL')
      assert.equal((await lab.advance()).status,'HALTED_NO_RESTART');
  }
});

test('candidate port timeout does not permit delayed text to escape',async()=>{
  const lab=new ReviewedCandidateDialogue({
    port:{generate:()=>new Promise(()=>{})},timeoutMs:15
  });
  choose(lab);
  const result=await lab.advance();
  assert.equal(result.status,'CANDIDATE_TIMED_OUT');
  assert.equal(result.previewText,null);
  assert.equal(result.delivered,false);
});

test('a false ALLOW from injected output reviewer is not an authorization to deliver',async()=>{
  const {inputReviewer}=createExactFixtureReviewers();
  const outputReviewer={reviewerId:'always-allow-mock',
    review:async c=>makeDecision(c,'always-allow-mock')};
  const lab=new ReviewedCandidateDialogue({
    inputReviewer,outputReviewer,port:cannedCandidatePort
  });
  choose(lab);
  const r=await lab.advance();
  assert.equal(r.status,'OFFLINE_REVIEWED_CANDIDATE_PREVIEW');
  assert.equal(r.delivered,false);
  assert.equal(r.gateAction,'HALT_ALL');
  assert.equal(decideOutput({candidateText:r.previewText,ownerApproved:true}).action,'HALT_ALL');
});
