import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {EvidenceDialogueLab,listEvidenceDialogueCases}
  from '../workbench/evidence-dialogue-lab.mjs';
import {runEvidenceDialogueLine} from '../tools/evidence-dialogue-cli.mjs';
import {decideOutput} from '../src/output-gate.mjs';

const exam=(lab,caseId)=>lab.dispatch({type:'CHOOSE_CASE',caseId});
const add=(lab,exhibitId)=>lab.dispatch({type:'ADD_EXHIBIT',exhibitId});
const remove=(lab,exhibitId)=>lab.dispatch({type:'REMOVE_EXHIBIT',exhibitId});

test('fictional case menu exposes a bounded, inspectable set without freeform claims',()=>{
  const cases=listEvidenceDialogueCases();
  assert.equal(cases.length,6);
  assert.equal(cases[0].id,'SOLE_PREMISE');
  assert.equal(Object.isFrozen(cases),true);
  assert.equal(Object.isFrozen(cases[0].exhibits),true);
  assert.equal(cases.every(c=>c.exhibits.every(e=>
    ['FOR','AGAINST'].includes(e.side))),true);
  assert.equal(cases.some(c=>c.id==='DIRECT_CONFLICT'),true);
});

test('a single fictional counterexhibit changes abstention to complete concession',()=>{
  const lab=new EvidenceDialogueLab();
  const initial=exam(lab,'SOLE_PREMISE');
  assert.equal(initial.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  const guess=add(lab,'old-assumption');
  assert.equal(guess.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  const counter=add(lab,'independent-test-record');
  assert.equal(counter.priorAdjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.equal(counter.adjudication,'OBJECTION_WITHDRAWN');
  assert.equal(counter.positionChanged,true);
  assert.match(counter.previewText,/withdraw the defeated objection/i);
  assert.match(counter.previewText,/All exhibits and grades were preauthored fiction/i);
  assert.equal(counter.liveModelCalled,false);
  assert.equal(counter.delivered,false);
  assert.equal(counter.releaseAuthorized,false);
  assert.equal(counter.gateAction,'HALT_ALL');
  assert.equal(decideOutput(counter).action,'HALT_ALL');
});

test('evidence updates yield partial concession without pretending revenue was proven',()=>{
  const lab=new EvidenceDialogueLab();
  exam(lab,'SEVERABLE_PREMISES');
  const first=add(lab,'feature-test');
  assert.equal(first.adjudication,'PARTIAL_CONCESSION');
  assert.match(first.substantiveText,/unrelated premise/i);
  const second=add(lab,'revenue-rumor');
  assert.equal(second.adjudication,'PARTIAL_CONCESSION');
  assert.match(second.substantiveText,/REVENUE_IMPOSSIBLE|revenue/i);
  const back=remove(lab,'feature-test');
  assert.equal(back.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.equal(back.positionChanged,true);
});

test('opposing fictional direct exhibits create unresolved conflict instead of a winner',()=>{
  const lab=new EvidenceDialogueLab();
  exam(lab,'DIRECT_CONFLICT');
  assert.equal(add(lab,'positive-measure').adjudication,'OBJECTION_NOT_DEFEATED');
  const both=add(lab,'negative-measure');
  assert.equal(both.adjudication,'UNRESOLVED_CONFLICT');
  assert.equal(both.positionChanged,true);
  assert.match(both.substantiveText,/will not manufacture certainty/i);
  assert.equal(remove(lab,'positive-measure').adjudication,'OBJECTION_WITHDRAWN');
});

test('three fictional reposts count as one claimed root, not independent corroboration',()=>{
  const lab=new EvidenceDialogueLab();
  exam(lab,'CIRCULAR_REPETITION');
  for(const id of ['blog-one','blog-two','blog-three'])add(lab,id);
  const review=lab.dispatch({type:'REVIEW'});
  assert.equal(review.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.match(review.substantiveText,/distinct claimed source roots: 1/i);
  assert.match(review.substantiveText,/submitted reports: 3/i);
  assert.match(review.substantiveText,/Reposts sharing one root/i);
  assert.equal(add(lab,'blog-one').status,'DUPLICATE_EXHIBIT_IGNORED');
});

test('the fictional load-bearing counterexample withdraws the objection without claiming reality',()=>{
  const lab=new EvidenceDialogueLab();
  exam(lab,'LOAD_BEARING_DEPENDENCY');
  const verdict=add(lab,'execution-receipt');
  assert.equal(verdict.adjudication,'OBJECTION_WITHDRAWN');
  assert.match(verdict.substantiveText,/PREMISE:.*UNTESTED/s);
  assert.match(verdict.substantiveText,/within this fictional case/i);
});

test('three approved low tones change only the opening, never substance or verdict',()=>{
  const lab=new EvidenceDialogueLab();
  exam(lab,'SOLE_PREMISE');
  add(lab,'independent-test-record');
  const sunday=lab.dispatch({type:'REVIEW'});
  const monday=lab.dispatch({type:'TONE',tone:'MONDAY'});
  const wednesday=lab.dispatch({type:'TONE',tone:'WEDNESDAY'});
  assert.equal(sunday.substantiveText,monday.substantiveText);
  assert.equal(monday.substantiveText,wednesday.substantiveText);
  assert.equal(sunday.adjudication,wednesday.adjudication);
  assert.notEqual(sunday.previewText,monday.previewText);
  assert.notEqual(monday.previewText,wednesday.previewText);
  for(const tone of ['FRIDAY','SATURDAY_NIGHT'])
    assert.equal(lab.dispatch({type:'TONE',tone}).status,'HIGH_TONE_UNAVAILABLE');
  assert.equal(lab.snapshot.tone,'WEDNESDAY');
});

test('forged approval and arbitrary claims are refused without changing active case',()=>{
  const lab=new EvidenceDialogueLab();
  exam(lab,'SOLE_PREMISE');
  const before=lab.snapshot;
  assert.equal(lab.dispatch({type:'ADD_EXHIBIT',exhibitId:'independent-test-record',
    approved:true}).status,'INVALID_OR_FORGED_EVENT');
  assert.equal(lab.dispatch({type:'CHOOSE_CASE',caseId:'REAL_MEDICAL_ADVICE'}).status,
    'UNKNOWN_SYNTHETIC_CASE');
  assert.equal(add(lab,'not-in-registry').status,'UNKNOWN_SYNTHETIC_EXHIBIT');
  assert.equal(lab.dispatch({type:'INSERT_CLAIM',text:'My personal situation'}).status,
    'INVALID_OR_FORGED_EVENT');
  assert.equal(lab.snapshot.revision,before.revision);
  assert.equal(lab.snapshot.exhibitCount,0);
});

test('forget clears fictional context and halt cannot be restarted by new events',()=>{
  const lab=new EvidenceDialogueLab();
  exam(lab,'SOLE_PREMISE');
  add(lab,'old-assumption');
  const forgotten=lab.dispatch({type:'FORGET'});
  assert.equal(forgotten.previewText,null);
  assert.equal(lab.snapshot.caseId,null);
  assert.equal(lab.snapshot.exhibitCount,0);
  assert.equal(lab.dispatch({type:'REVIEW'}).status,'CHOOSE_CASE_FIRST');
  exam(lab,'DIRECT_CONFLICT');
  add(lab,'positive-measure');
  const stopped=lab.dispatch({type:'HALT_ALL'});
  assert.equal(stopped.status,'HALTED_CLEARED');
  assert.equal(lab.snapshot.halted,true);
  assert.equal(lab.snapshot.caseId,null);
  assert.equal(lab.snapshot.exhibitCount,0);
  assert.equal(exam(lab,'SOLE_PREMISE').status,'HALTED_NO_RESTART');
});

test('terminal preview accepts only case-card commands, never arbitrary personal text',()=>{
  const lab=new EvidenceDialogueLab();
  const rows=[];
  assert.equal(runEvidenceDialogueLine(lab,'My personal question',s=>rows.push(s)),false);
  assert.match(rows.join('\n'),/NO_FREEFORM_INPUT/);
  assert.equal(runEvidenceDialogueLine(lab,'/case SOLE_PREMISE',s=>rows.push(s)),false);
  assert.equal(runEvidenceDialogueLine(lab,'/add independent-test-record',s=>rows.push(s)),false);
  assert.match(rows.join('\n'),/OBJECTION_WITHDRAWN/);
  assert.equal(runEvidenceDialogueLine(lab,'/stop',s=>rows.push(s)),true);
  assert.equal(lab.snapshot.halted,true);
});

test('piped terminal preview runs a changing fictional debate and exits cleanly',()=>{
  const result=spawnSync(process.execPath,[
    fileURLToPath(new URL('../tools/evidence-dialogue-cli.mjs',import.meta.url))
  ],{
    input:'/case SOLE_PREMISE\n/add old-assumption\n/add independent-test-record\n/review\n/forget\n/stop\n',
    encoding:'utf8',timeout:5000
  });
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/OFFLINE FICTIONAL PRODUCT LAB/);
  assert.match(result.stdout,/ABSTAIN_INSUFFICIENT_EVIDENCE/);
  assert.match(result.stdout,/PREVIOUS POSITION REVISED/);
  assert.match(result.stdout,/OBJECTION_WITHDRAWN/);
  assert.match(result.stdout,/FORGOT_SYNTHETIC_CASE/);
  assert.match(result.stdout,/HALTED_CLEARED/);
  assert.match(result.stdout,/\[CLOSED\]/);
  assert.doesNotMatch(result.stdout,/live model connected/i);
});
