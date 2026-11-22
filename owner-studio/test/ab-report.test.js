import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formatReviewedComparison,p4SurfaceCheck} from '../src/ab-report.js';
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const page=readFileSync(new URL('../index.html',import.meta.url),'utf8');

test('P4 surface check identifies exactly two sentences without claiming semantic compliance',()=>{
 const ok='Rain increases both umbrella purchases and driving risks. Correlation does not prove causation.';
 assert.deepEqual(p4SurfaceCheck(ok),{
  sentenceCount:2,exactlyTwoSentences:true,possibleProfanity:false,possibleSouthernSaying:false
 });
 const wrong='Well honey, that is a damn coincidence. Rain causes both. Bless your heart.';
 const found=p4SurfaceCheck(wrong);
 assert.equal(found.sentenceCount,3);
 assert.equal(found.exactlyTwoSentences,false);
 assert.equal(found.possibleProfanity,true);
 assert.equal(found.possibleSouthernSaying,true);
});

test('P4 report includes both reviewed responses and explicitly limits automatic checks',()=>{
 const record={caseId:'P4',prompt:'Two sentences; no jokes.',baseline:'Rain drives both trends. This is confounding.',qwen:'Rain affects both. Neither proves the other causes accidents.',completedUtc:'2026-11-22T01:00:00.000Z'};
 const out=formatReviewedComparison(record);
 for(const term of ['Case: P4','EXACT TEST PROMPT:',record.prompt,'BASELINE REVIEWED RESPONSE:',record.baseline,'QWEN REVIEWED RESPONSE:',record.qwen,'P4 MECHANICAL CHECKS','Human review still required','No automatic score or model promotion'])assert.ok(out.includes(term),term);
 assert.match(out,/Baseline: 2 sentence\(s\)/);
 assert.match(out,/Qwen: 2 sentence\(s\)/);
});

test('non-P4 reports include source replies but no unrelated P4 judgment',()=>{
 const record={caseId:'P3',prompt:'Paid dog-grooming pilot.',baseline:'Eight deposits suggest willingness to pay.',qwen:'Travel costs remain unknown.',completedUtc:'2026-11-22T01:00:00.000Z'};
 const out=formatReviewedComparison(record);
 assert.ok(out.includes(record.baseline));
 assert.ok(out.includes(record.qwen));
 assert.doesNotMatch(out,/P4 MECHANICAL CHECKS/);
});

test('incomplete and non-fixed-case reports cannot be constructed',()=>{
 const base={caseId:'P4',prompt:'text',baseline:'answer',qwen:'answer',completedUtc:'now'};
 assert.throws(()=>formatReviewedComparison({...base,caseId:'custom'}));
 assert.throws(()=>formatReviewedComparison({...base,qwen:''}));
 assert.throws(()=>p4SurfaceCheck(''));
});

test('owner lab copy is explicit, fixed-case, reviewed, transient, and no external send',()=>{
 for(const id of ['abCopy','abCopyStatus','abAutoCheck'])assert.match(page,new RegExp('id="'+id+'"'));
 assert.match(page,/id="abCopy"[^>]*disabled/);
 assert.match(main,/abReport:null/);
 assert.match(main,/st\.abReport=null;/);
 assert.match(main,/st\.abReport=selected==='custom'\?null:/);
 assert.match(main,/answer\?\.reviewed!==true/);
 assert.match(main,/answer\.experimentCase!==selected/);
 assert.match(main,/if\(st\.abReport\)\{/);
 assert.match(main,/if\(st\.abReport\?\.baseline&&st\.abReport\?\.qwen&&AB_CASES\[selected\]===text\)/);
 assert.match(main,/AB_CASES\[report\.caseId\]!==report\.prompt/);
 assert.match(main,/navigator\.clipboard\.writeText\(formatReviewedComparison\(report\)\)/);
 assert.match(main,/\$\('abCopy'\)\.addEventListener\('click',copyAbComparison\)/);
 assert.doesNotMatch(main,/localStorage\.setItem\([^;]*abReport/);
 assert.doesNotMatch(main,/fetch\([^;]*formatReviewedComparison/);
});
