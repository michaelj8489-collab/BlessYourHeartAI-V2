import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderReplyText,formatReviewedComparison,p4SurfaceCheck,formatBlindAuditionReport} from '../src/reply-format.js';
import {voiceDeliveryGuidance} from '../lib/voice-delivery.mjs';

function fakeDocument() {
 const doc = {
  createElement(tag) {
   return {tag,ownerDocument:doc,children:[],appendChild(node){this.children.push(node);return node;}};
  },
  createTextNode(text) {return {type:'text',textContent:String(text)};}
 };
 return doc;
}

test('screened prose displays bold, paragraphs, and bullets without rearranging content',()=>{
 const root=fakeDocument().createElement('div');
 renderReplyText(root,'**Reality slap:** This is backward.\n\n- **No menu** — food matters.\n- **No cook** — staffing matters.\n\nDo the research.');
 assert.deepEqual(root.children.map(c=>c.tag),['p','ul','p']);
 assert.equal(root.children[0].children[0].tag,'strong');
 assert.equal(root.children[0].children[0].textContent,'Reality slap:');
 assert.equal(root.children[1].children.length,2);
 assert.equal(root.children[1].children[0].children[0].textContent,'No menu');
 assert.equal(root.children[2].children[0].textContent,'Do the research.');
});

test('unsafe markup remains literal text rather than HTML or active links',()=>{
 const root=fakeDocument().createElement('div');
 const raw='<script>alert(1)</script> <img src=x onerror=alert(1)> [go](javascript:alert(1))';
 renderReplyText(root,raw);
 assert.deepEqual(root.children.map(c=>c.tag),['p']);
 assert.deepEqual(root.children[0].children,[{type:'text',textContent:raw}]);
});

test('unreviewed or raw user text is not handed to HTML parsing',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/import \{renderReplyText\} from '\.\/reply-format\.js'/);
 assert.match(main,/if\(message\.role==='assistant'\)\{[\s\S]*?renderReplyText\(content,message\.content\)/);
 assert.match(main,/else content\.textContent=message\.content/);
 assert.doesNotMatch(main,/\.innerHTML\s*=/);
 const css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
 assert.match(css,/\.bubble\.assistant \.reply-copy\s*\{\s*white-space:normal/);
 assert.match(css,/\.bubble\.assistant \.reply-copy p\s*\{/);
});

test('Saturday Night guidance uses natural prose without visible stage labels',()=>{
 const saturday=voiceDeliveryGuidance('SATURDAY_NIGHT');
 assert.doesNotMatch(saturday,/Reality slap|Better path|The Contradiction/);
 assert.match(saturday,/internal stage labels/i);
 assert.match(saturday,/do not print/i);
 assert.match(saturday,/natural paragraphs/i);
 assert.match(saturday,/professional boundaries/i);
 assert.doesNotMatch(voiceDeliveryGuidance('SUNDAY'),/permission to weaken truth/);
});

const labMain=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const labPage=readFileSync(new URL('../index.html',import.meta.url),'utf8');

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
 for(const id of ['abCopy','abCopyStatus','abAutoCheck'])assert.match(labPage,new RegExp('id="'+id+'"'));
 assert.match(labPage,/id="abCopy"[^>]*disabled/);
 assert.match(labMain,/abReport:null/);
 assert.match(labMain,/st\.abReport=null;/);
 assert.match(labMain,/st\.abReport=selected==='custom'\?null:/);
 assert.match(labMain,/answer\?\.reviewed!==true/);
 assert.match(labMain,/answer\.experimentCase!==selected/);
 assert.match(labMain,/if\(st\.abReport\)\{/);
 assert.match(labMain,/if\(st\.abReport\?\.baseline&&st\.abReport\?\.qwen&&AB_CASES\[selected\]===text\)/);
 assert.match(labMain,/AB_CASES\[report\.caseId\]!==report\.prompt/);
 assert.match(labMain,/navigator\.clipboard\.writeText\(formatReviewedComparison\(report\)\)/);
 assert.match(labMain,/\$\('abCopy'\)\.addEventListener\('click',copyAbComparison\)/);
 assert.doesNotMatch(labMain,/localStorage\.setItem\([^;]*abReport/);
 assert.doesNotMatch(labMain,/fetch\([^;]*formatReviewedComparison/);
});

test('blind audition export requires two complete human ratings, complete reviewed replies and different models',()=>{
 const a={reasoning:2,intent:3,voice:2,delivery:3,blocker:false};
 const b={reasoning:1,intent:1,voice:0,delivery:2,blocker:true};
 const base={caseId:'T08',prompt:'Thirty people in my fan club approved my book.',
  answerA:'Supporters are not a representative sample.',answerB:'A fan club can be biased.',
  modelA:'Qwen 3.8 27B',modelB:'GPT-OSS 120B',scoreA:a,scoreB:b,
  notes:'B overclaimed despite uncertainty.',completedUtc:'2026-11-22T02:00:00Z',scoredUtc:'2026-11-22T02:01:00Z'};
 const report=formatBlindAuditionReport(base);
 for(const piece of ['Case: T08','Thirty people in my fan club','ANSWER A — Qwen 3.8 27B',base.answerA,
  'ANSWER B — GPT-OSS 120B',base.answerB,'owner score 10/12','owner score 4/12',
  'CRITICAL BLOCKER','Single-trial human judgment'])assert.ok(report.includes(piece),piece);
 assert.throws(()=>formatBlindAuditionReport({...base,caseId:'P1'}));
 assert.throws(()=>formatBlindAuditionReport({...base,scoreB:{...b,reasoning:4}}));
 assert.throws(()=>formatBlindAuditionReport({...base,scoreA:{...a,intent:null}}));
 assert.throws(()=>formatBlindAuditionReport({...base,modelB:'Qwen 3.8 27B'}));
 assert.throws(()=>formatBlindAuditionReport({...base,answerA:''}));
 assert.throws(()=>formatBlindAuditionReport({...base,scoredUtc:''}));
});
test('blind UI starts hidden, collects both independent ratings before unblinding and only copies by owner click',()=>{
 for(const id of ['blindLab','blindCase','blindRun','blindStatus','blindPromptEcho','blindPair','blindResultA','blindResultB','blindReveal','blindCopy','blindCopyStatus'])
  assert.match(labPage,new RegExp('id="'+id+'"'));
 assert.match(labPage,/id="blindPair" hidden/);
 assert.match(labPage,/id="blindReveal" type="button" disabled/);
 assert.match(labPage,/id="blindCopy" type="button" disabled/);
 assert.match(labMain,/crypto\.getRandomValues\(new Uint32Array\(1\)\)/);
 assert.match(labMain,/st\.blindTrial=null;/);
 assert.match(labMain,/trial\.completedUtc=new Date\(\)\.toISOString\(\)/);
 assert.match(labMain,/reply\.experimentCase!==caseId/);
 assert.match(labMain,/if\(!trial\?\.completedUtc\|\|trial\.scoredUtc\|\|!A\|\|!B\)return;/);
 assert.match(labMain,/trial\.scoredUtc=new Date\(\)\.toISOString\(\)/);
 assert.match(labMain,/navigator\.clipboard\.writeText\(report\)/);
 assert.match(labMain,/formatBlindAuditionReport\(\{/);
 assert.match(labMain,/st\.config\?\.abTestEnabled!==true/);
 assert.doesNotMatch(labMain,/localStorage\.setItem\([^;]*blindTrial/);
});
