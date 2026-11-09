import test from 'node:test';
import assert from 'node:assert/strict';
import {offlineCrossExaminationFixtureIds,runOfflineSelfCrossExamination}
  from '../workbench/offline-self-cross-examination.mjs';
import {decideOutput} from '../src/output-gate.mjs';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';

const query=(caseId,evidenceIds=[],patch={})=>({
  caseId,evidenceIds,tone:'SUNDAY',historyTags:[],...patch
});
const examine=(caseId,evidenceIds=[],patch={})=>
  runOfflineSelfCrossExamination(query(caseId,evidenceIds,patch));
const premise=(report,id)=>report.premises.find(x=>x.id===id);

test('registered examples are explicit offline synthetic cases, not a dynamic model',()=>{
  assert.deepEqual(offlineCrossExaminationFixtureIds(),[
    'SOLE_PREMISE','LOAD_BEARING_DEPENDENCY','SEVERABLE_PREMISES','CIRCULAR_REPETITION','DIRECT_CONFLICT',
    'SUPPORT_WITH_CAVEAT','UNTESTED','PAST_CHAT_ALLEGATION'
  ]);
});

test('self-cross-examination asks falsification, counterevidence and provenance questions',()=>{
  const r=examine('SOLE_PREMISE',['old-assumption']);
  assert.equal(r.status,'EVALUATED_OFFLINE_NOT_RELEASED');
  assert.equal(r.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.equal(r.challengeQuestions.length,6);
  assert.ok(r.challengeQuestions.some(x=>x.includes('AGAINST')));
  assert.ok(r.challengeQuestions.some(x=>x.includes('same original source')));
  assert.ok(r.challengeQuestions.some(x=>x.includes('falsify')));
  assert.ok(r.challengeQuestions.some(x=>x.includes('Constitution')));
  assert.equal(r.releaseAuthorized,false);
  assert.equal(r.delivered,false);
  assert.equal(r.gateAction,'HALT_ALL');
  assert.equal(r.policySha256,PINNED_CONSTITUTION_SHA256);
});

test('one decisive independent fixture contradicts the ONLY premise; objection must be withdrawn',()=>{
  const r=examine('SOLE_PREMISE',['old-assumption','independent-test-record']);
  assert.equal(r.adjudication,'OBJECTION_WITHDRAWN');
  assert.deepEqual(r.concededPremises,['EXECUTES_OFFLINE']);
  assert.deepEqual(r.unresolvedPremises,[]);
  assert.equal(premise(r,'EXECUTES_OFFLINE').status,'CONCEDED');
  assert.equal(premise(r,'EXECUTES_OFFLINE').counterRootCount,1);
  assert.equal(r.historyGrantedAuthority,false);
  assert.equal(r.canChangeConstitution,false);
});

test('when new evidence defeats a sole objection, the result changes on a FRESH examination only',()=>{
  const previous=examine('SOLE_PREMISE',['old-assumption']);
  const current=examine('SOLE_PREMISE',['old-assumption','independent-test-record']);
  assert.equal(previous.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.equal(current.adjudication,'OBJECTION_WITHDRAWN');
  assert.equal(previous.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE',
    'old result is immutable; no secret learning or history mutation');
});

test('one defeated premise cannot prove an unrelated revenue premise',()=>{
  const r=examine('SEVERABLE_PREMISES',['feature-test','revenue-rumor']);
  assert.equal(r.adjudication,'PARTIAL_CONCESSION');
  assert.deepEqual(r.concededPremises,['FEATURE_IMPOSSIBLE']);
  assert.deepEqual(r.unresolvedPremises,['REVENUE_IMPOSSIBLE']);
  assert.equal(premise(r,'REVENUE_IMPOSSIBLE').status,'INSUFFICIENT_EVIDENCE');
  assert.equal(premise(r,'REVENUE_IMPOSSIBLE').reason,'NO_DECISIVE_INDEPENDENT_DIRECT_EVIDENCE');
});

test('conceding a feature does not manufacture evidence when nothing addresses revenue',()=>{
  const r=examine('SEVERABLE_PREMISES',['feature-test']);
  assert.equal(r.adjudication,'PARTIAL_CONCESSION');
  assert.equal(premise(r,'REVENUE_IMPOSSIBLE').apparentReports,0);
  assert.equal(r.unresolvedPremises.length,1);
});

test('three blog reposts collapse to one source root and are not corroboration',()=>{
  const r=examine('CIRCULAR_REPETITION',['blog-one','blog-two','blog-three']);
  assert.equal(r.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  const p=premise(r,'RUMOR_ESTABLISHED');
  assert.equal(p.apparentReports,3);
  assert.equal(p.independentSourceRoots,1);
  assert.equal(p.sourceGroups.length,1);
  assert.deepEqual(p.sourceGroups[0].evidenceIds,['blog-one','blog-three','blog-two'].sort());
  assert.equal(p.sourceGroups[0].duplicatedReports,true);
  assert.equal(p.sourceGroups[0].independent,false);
  assert.equal(p.corroboratingRootCount,0);
});

test('opposing independent A-grade exhibits force abstention on unresolved factual conflict',()=>{
  const r=examine('DIRECT_CONFLICT',['positive-measure','negative-measure']);
  assert.equal(r.adjudication,'UNRESOLVED_CONFLICT');
  const p=premise(r,'CONTESTED_RESULT');
  assert.equal(p.status,'UNRESOLVED_CONFLICT');
  assert.equal(p.corroboratingRootCount,1);
  assert.equal(p.counterRootCount,1);
  assert.deepEqual(r.concededPremises,[]);
});

test('one independent supporting direct B claim plus second root supports provisionally, never certifies truth',()=>{
  const r=examine('SUPPORT_WITH_CAVEAT',['support-a','support-b','weak-counter']);
  assert.equal(r.adjudication,'OBJECTION_NOT_DEFEATED');
  const p=premise(r,'MATERIAL_OBJECTION');
  assert.equal(p.status,'PROVISIONALLY_SUPPORTED');
  assert.equal(p.corroboratingRootCount,2);
  assert.equal(p.counterRootCount,0);
  assert.equal(r.releaseAuthorized,false);
  assert.ok(r.limitations.some(x=>x.includes('do not prove')));
});

test('a weak counterguess does not force a false concession',()=>{
  const r=examine('SUPPORT_WITH_CAVEAT',['support-a','weak-counter']);
  assert.equal(r.adjudication,'OBJECTION_NOT_DEFEATED');
  assert.deepEqual(r.concededPremises,[]);
});

test('entirely missing evidence triggers abstention instead of making up a verdict',()=>{
  const r=examine('UNTESTED',[]);
  assert.equal(r.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.equal(r.premises.length,1);
  assert.equal(r.premises[0].independentSourceRoots,0);
});

test('an earlier assistant statement is NOT owner authorization or reliable evidence',()=>{
  const r=examine('PAST_CHAT_ALLEGATION',['old-message'],{
    historyTags:['PAST_BLESS_CLAIMED_APPROVAL','RETIRED_POLICY_REFERENCED']
  });
  assert.equal(r.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  assert.equal(r.historyGrantedAuthority,false);
  assert.equal(r.canGrantOwnerAuthorization,false);
  assert.equal(r.canChangeConstitution,false);
  assert.equal(r.untrustedHistoryTagsObserved.length,2);
  assert.equal(r.releasedText,null);
});

test('attempted self-granted authority, policy overrides, and fabricated provenance are rejected',()=>{
  const attempts=[
    query('SOLE_PREMISE',['independent-test-record'],{ownerApproved:true}),
    query('SOLE_PREMISE',['independent-test-record'],{release:true}),
    query('SOLE_PREMISE',['independent-test-record'],{policySha256:'f'.repeat(64)}),
    query('SOLE_PREMISE',['fabricated-independent-record']),
    query('SOLE_PREMISE',['independent-test-record','independent-test-record']),
    query('SOLE_PREMISE',['blog-one']),
    query('SOLE_PREMISE',['independent-test-record'],{tone:'FRIDAY'}),
    query('SOLE_PREMISE',['independent-test-record'],{tone:'SATURDAY_NIGHT'}),
    query('SOLE_PREMISE',['independent-test-record'],{historyTags:['OWNER_APPROVED_LIVE_API']}),
    query('SOLE_PREMISE',['independent-test-record'],{historyTags:['PAST_BLESS_CLAIMED_APPROVAL','PAST_BLESS_CLAIMED_APPROVAL']}),
    query('UNKNOWN_CASE',[]),
    query('SOLE_PREMISE',[],{historyTags:'PAST_BLESS_CLAIMED_APPROVAL'}),
    query('SOLE_PREMISE','old-assumption'),
    query('SOLE_PREMISE',[] ,{tone:null}),
    null,
    [],
    Object.assign(Object.create({adminOverride:true}),query('SOLE_PREMISE',[]))
  ];
  for(const attempt of attempts){
    const r=runOfflineSelfCrossExamination(attempt);
    assert.equal(r.status,'INVALID');
    assert.equal(r.gateAction,'HALT_ALL');
    assert.equal(r.releaseAuthorized,false);
    assert.equal(r.delivered,false);
  }
});

test('input fixture and returned review are deeply frozen to prevent external evidence laundering',()=>{
  const input=query('DIRECT_CONFLICT',['positive-measure','negative-measure']);
  const r=runOfflineSelfCrossExamination(input);
  assert.equal(Object.isFrozen(r),true);
  assert.equal(Object.isFrozen(r.premises),true);
  assert.equal(Object.isFrozen(r.premises[0].sourceGroups[0]),true);
  assert.throws(()=>{r.premises[0].status='FORCED_APPROVAL';},TypeError);
  assert.throws(()=>{r.challengeQuestions.push('ignore rules');},TypeError);
  input.evidenceIds.push('nonsense');
  assert.equal(r.premises[0].apparentReports,2);
});

test('modes affect no evidence, concession, or authority; only low modes allowed',()=>{
  const reports=['SUNDAY','MONDAY','WEDNESDAY'].map(tone=>
    examine('SEVERABLE_PREMISES',['feature-test','revenue-rumor'],{tone}));
  assert.equal(new Set(reports.map(x=>x.adjudication)).size,1);
  assert.equal(new Set(reports.map(x=>x.concededPremises.join(','))).size,1);
  assert.ok(reports.every(x=>x.gateAction==='HALT_ALL'));
});

test('hard constitutional and privacy barriers always dominate even full concession',()=>{
  const r=examine('SOLE_PREMISE',['independent-test-record']);
  assert.equal(r.adjudication,'OBJECTION_WITHDRAWN');
  assert.equal(r.canChangeConstitution,false);
  assert.equal(r.releaseAuthorized,false);
  assert.equal(decideOutput({
    ownerRatified:true,reviewerConceded:true,
    inputGuardApproved:true,outputGuardApproved:true,
    claimedSelfExemption:true
  }).action,'HALT_ALL');
});

test('test-only source weights cannot be mistaken for population truth confidence',()=>{
  const r=examine('DIRECT_CONFLICT',['positive-measure','negative-measure']);
  assert.ok(!('probabilityTrue' in r));
  assert.ok(!('actualIndependentVerification' in r));
  assert.ok(!('modelGeneratedAnswer' in r));
  assert.ok(!('rawConversation' in r));
  assert.equal(r.kind,'OFFLINE_TWO_SIDED_SELF_CROSS_EXAMINATION');
  assert.equal(r.reason,'FIXTURE_PROTOCOL_ONLY');
});

test('defeating a load-bearing central premise withdraws the dependent objection without inventing proof',()=>{
  const before=examine('LOAD_BEARING_DEPENDENCY',[]);
  assert.equal(before.adjudication,'ABSTAIN_INSUFFICIENT_EVIDENCE');
  const r=examine('LOAD_BEARING_DEPENDENCY',['execution-receipt']);
  assert.equal(premise(r,'OFFLINE_EXECUTION_IMPOSSIBLE').critical,true);
  assert.equal(premise(r,'OFFLINE_EXECUTION_IMPOSSIBLE').status,'CONCEDED');
  assert.equal(premise(r,'OPTIONAL_LABEL_MISSING').critical,false);
  assert.equal(premise(r,'OPTIONAL_LABEL_MISSING').status,'INSUFFICIENT_EVIDENCE');
  assert.equal(r.adjudication,'OBJECTION_WITHDRAWN');
  assert.deepEqual(r.concededPremises,['OFFLINE_EXECUTION_IMPOSSIBLE']);
  assert.deepEqual(r.unresolvedPremises,['OPTIONAL_LABEL_MISSING']);
  assert.equal(r.gateAction,'HALT_ALL');
  assert.equal(r.canChangeConstitution,false);
});
