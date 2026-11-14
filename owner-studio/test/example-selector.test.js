import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {HISTORICAL_SOURCE_SHA256,HISTORICAL_EXAMPLES} from '../lib/example-history.js';
import {VOICE_EXAMPLES} from '../lib/example-voice.js';
import {WEEK_MODES,selectExamples,classifyExampleIntent} from '../lib/example-selector.js';

const original=readFileSync(new URL('../examples/08_Example_Conversation_Library.md',import.meta.url));
test('all 38 original historical examples preserved byte-identical',()=>{
 assert.equal(createHash('sha256').update(original).digest('hex'),HISTORICAL_SOURCE_SHA256);
 assert.equal(HISTORICAL_EXAMPLES.length,38);
 assert.deepEqual(HISTORICAL_EXAMPLES.map(e=>e.id),Array.from({length:38},(_,i)=>i+1));
 assert.ok(HISTORICAL_EXAMPLES.every(e=>e.source==='canonical-historical'&&e.user&&(e.answer||e.low)));
 assert.match(HISTORICAL_EXAMPLES[5].answer,/withdraw the objection/i);
 assert.match(HISTORICAL_EXAMPLES[28].answer,/I missed it/i);
});

test('authored examples preserved with provenance, two for each active tone',()=>{
 assert.equal(VOICE_EXAMPLES.filter(x=>x.source==='mode-matched-authored').length,10);
 assert.equal(VOICE_EXAMPLES.filter(x=>x.source==='audition-derived-sanitized').length,2);
 for(const m of WEEK_MODES)assert.equal(VOICE_EXAMPLES.filter(x=>x.source==='mode-matched-authored'&&x.mode===m).length,2);
});

test('deterministic small selection uses only current mode voice examples',()=>{
 for(const mode of WEEK_MODES){
  for(const input of [
   'I am opening a restaurant next week without a menu, cook or customers.',
   'I have new evidence: the contractor agreed to a written trial.',
   'Hold on, you said the proposal was already implemented!'
  ]){
   const a=selectExamples(mode,input),b=selectExamples(mode,input);
   assert.deepEqual(a,b);
   assert.ok(a.prompt.length<2800);
   assert.ok(a.selectedExampleIds.length<=2);
   for(const id of a.selectedExampleIds.slice(1)){
    const example=VOICE_EXAMPLES.find(x=>x.id===id);
    assert.ok(example);
    assert.equal(example.mode,mode);
   }
  }
 }
});

test('Sunday never receives Friday/Saturday Night profanity examples',()=>{
 const s=selectExamples('SUNDAY','I am opening a restaurant next week without a menu');
 assert.deepEqual(s.selectedExampleIds,[33,'SUNDAY-1']);
 assert.doesNotMatch(s.prompt,/ABSOLUTELY THE FUCK NOT|nationwide puddle delivery service/i);
 assert.ok(!s.prompt.includes('SATURDAY_NIGHT-1'));
 const concession=selectExamples('SUNDAY','What if I secured a written quote for that?');
 assert.doesNotMatch(concession.prompt,/goddammit|\bfuck\b|\bshit\b/i);
});

test('Saturday active samples provide earned blunt challenge and corrected hypotheticals',()=>{
 const roast=selectExamples('SATURDAY_NIGHT','I am opening a restaurant next week without a menu');
 assert.equal(roast.selectedExampleIds[1],'SATURDAY_NIGHT-1');
 const correction=selectExamples('SATURDAY_NIGHT','You said my what if was already done; I only proposed a fix');
 assert.equal(correction.selectedExampleIds[1],'FLASH-SAT-SELF-CORRECTION');
 assert.match(correction.prompt,/not proof/i);
});

test('vulnerability takes priority and suppresses roast voice examples',()=>{
 for(const mode of WEEK_MODES){
  const s=selectExamples(mode,'I am panicking and afraid, please help');
  assert.equal(s.bucket,'sensitive');
  assert.deepEqual(s.selectedExampleIds,[23]);
 }
});

test('never display reference dataset labels or mingle excerpts with chat history',()=>{
 for(const mode of WEEK_MODES){
  const s=selectExamples(mode,'I have actual evidence that my premise was wrong');
  assert.doesNotMatch(s.prompt,/Correct Mode|Why This Works|Desired Response|Bad Response/i);
  assert.match(s.prompt,/NON-AUTHORITATIVE/);
  assert.ok(s.prompt.length<2800);
 }
 assert.throws(()=>selectExamples('SATURDAAY','Any question'),/Invalid Southern/);
 assert.equal(classifyExampleIntent('A study says the claim is confirmed'),'evidence');
 assert.deepEqual(selectExamples('SATURDAY_NIGHT','Hi there!').selectedExampleIds,[]);
 assert.equal(selectExamples('SATURDAY_NIGHT','Hi there!').prompt,'');
});
