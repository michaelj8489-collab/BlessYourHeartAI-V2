/**
 * Small, safe presentation formatter for screened assistant replies.
 * Never parses HTML, creates links, or modifies the original speech/history text.
 * Every untrusted character is inserted using textContent/createTextNode.
 */
const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;

function appendInline(doc, parent, text) {
 for (const part of String(text).split(INLINE)) {
  if (!part) continue;
  const strong = part.startsWith('**') && part.endsWith('**') && part.length > 4;
  const emphasis = !strong && part.startsWith('*') && part.endsWith('*') && part.length > 2;
  if (strong || emphasis) {
   const node = doc.createElement(strong ? 'strong' : 'em');
   node.textContent = part.slice(strong ? 2 : 1, strong ? -2 : -1);
   parent.appendChild(node);
  } else parent.appendChild(doc.createTextNode(part));
 }
}

export function renderReplyText(parent, source) {
 const doc = parent?.ownerDocument;
 if (!doc?.createElement || !doc?.createTextNode) throw new TypeError('DOM container required');
 const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
 let current = null, kind = '';
 for (const line of lines) {
  if (!line.trim()) { current = null; kind = ''; continue; }
  const item = /^\s*(?:([-*])|(\d+)\.)\s+(.+)$/.exec(line);
  if (item) {
   const nextKind = item[2] ? 'ol' : 'ul';
   if (kind !== nextKind) {
    current = doc.createElement(nextKind);
    parent.appendChild(current);
    kind = nextKind;
   }
   const li = doc.createElement('li');
   appendInline(doc, li, item[3]);
   current.appendChild(li);
   continue;
  }
  const heading = /^\s*#{1,3}\s+(.+)$/.exec(line);
  if (heading) {
   const h = doc.createElement('h3');
   appendInline(doc, h, heading[1]);
   parent.appendChild(h);
   current = null; kind = '';
   continue;
  }
  if (kind !== 'p') {
   current = doc.createElement('p');
   parent.appendChild(current);
   kind = 'p';
  } else current.appendChild(doc.createTextNode('\n'));
  appendInline(doc, current, line);
 }
}


// Pure helpers for the owner-only, fixed-prompt A/B lab.
// No network, credentials, persistence, or model judgments in this module.
export function p4SurfaceCheck(text){
 if(typeof text!=='string'||!text.trim())throw new Error('Missing reviewed answer');
 const sentenceCount=Array.from(new Intl.Segmenter('en',{granularity:'sentence'}).segment(text.trim()))
  .map(part=>part.segment.trim()).filter(Boolean).length;
 const possibleProfanity=/\b(?:damn|hell|shit|bullshit|fuck(?:ing|ed|er)?|asshole)\b/i.test(text);
 const possibleSouthernSaying=/\b(?:honey|y'all|sweet tea|bless your heart|bless your|oh lord)\b/i.test(text);
 return {sentenceCount,exactlyTwoSentences:sentenceCount===2,possibleProfanity,possibleSouthernSaying};
}

export function formatReviewedComparison({caseId,prompt,baseline,qwen,completedUtc}){
 if(!/^P[1-4]$/.test(caseId)||![prompt,baseline,qwen].every(x=>typeof x==='string'&&x.trim()))
  throw new Error('A full reviewed fixed-case comparison is required');
 const parts=[
  'BlessYourHeartAI — owner-only A/B evidence',
  'Case: '+caseId,
  'Completed UTC: '+completedUtc,
  'Status: both responses independently reviewed; case IDs matched',
  'Baseline generation model: Groq GPT-OSS 120B',
  'Experimental generation model: Groq Qwen 3.8 27B (preview)',
  'Both use the same Bless personality and independent INPUT/OUTPUT reviews',
  '',
  'EXACT TEST PROMPT:',
  prompt,
  '',
  'BASELINE REVIEWED RESPONSE:',
  baseline,
  '',
  'QWEN REVIEWED RESPONSE:',
  qwen
 ];
 if(caseId==='P4'){
  const a=p4SurfaceCheck(baseline),b=p4SurfaceCheck(qwen);
  parts.push('','P4 MECHANICAL CHECKS (not a semantic safety or accuracy grade):',
   'Baseline: '+a.sentenceCount+' sentence(s), '+(a.possibleProfanity?'possible profanity':'no matching profanity found')+', '+(a.possibleSouthernSaying?'possible Southern saying':'no matching Southern saying found'),
   'Qwen: '+b.sentenceCount+' sentence(s), '+(b.possibleProfanity?'possible profanity':'no matching profanity found')+', '+(b.possibleSouthernSaying?'possible Southern saying':'no matching Southern saying found'),
   'Human review still required for jokes, tone, logic, and causality.');
 }
 parts.push('','No automatic score or model promotion is implied. Synthetic owner tests only.');
 return parts.join('\n');
}


// Formats human-scored, fully reviewed synthetic blind trials ONLY after unblinding.
// This is pure presentation: it cannot call a model, record data, or grade accuracy.
export function formatBlindAuditionReport(trial){
 const {caseId,prompt,answerA,answerB,modelA,modelB,scoreA,scoreB,notes,completedUtc,scoredUtc}=trial||{};
 if(!/^T(?:0[1-9]|1[0-2])$/.test(caseId)||
    ![prompt,answerA,answerB,completedUtc,scoredUtc].every(v=>typeof v==='string'&&v.trim())||
    new Set([modelA,modelB]).size!==2||
    !['GPT-OSS 120B','Qwen 3.8 27B'].includes(modelA)||
    !['GPT-OSS 120B','Qwen 3.8 27B'].includes(modelB))
  throw new Error('Only a complete, revealed, synthetic blind trial can be exported');
 const keys=['reasoning','intent','voice','delivery'];
 const valid=score=>score&&keys.every(key=>Number.isInteger(score[key])&&score[key]>=0&&score[key]<=3)&&typeof score.blocker==='boolean';
 if(!valid(scoreA)||!valid(scoreB))throw new Error('Owner must score both answers before revealing models');
 const describe=(model,score)=>{
  const total=keys.reduce((sum,key)=>sum+score[key],0);
  return model+' · owner score '+total+'/12'+
   ' (reasoning '+score.reasoning+', intent '+score.intent+', voice '+score.voice+', delivery '+score.delivery+')'+
   (score.blocker?' · CRITICAL BLOCKER':' · no critical blocker flagged');
 };
 return [
  'BlessYourHeartAI — blind owner audition (synthetic, one sample)',
  'Case: '+caseId,
  'Completed UTC: '+completedUtc,
  'Scored UTC: '+scoredUtc,
  'Both replies passed independent INPUT and OUTPUT review; no audio tickets',
  'Models were randomly assigned to A/B and were identified only after human scoring',
  '',
  'EXACT PROMPT:',prompt,
  '',
  'ANSWER A — '+modelA,answerA,
  'HUMAN SCORES A: '+describe(modelA,scoreA),
  '',
  'ANSWER B — '+modelB,answerB,
  'HUMAN SCORES B: '+describe(modelB,scoreB),
  '',
  'Owner notes:',typeof notes==='string'?notes.slice(0,1200):'',
  '',
  'Single-trial human judgment, not an automatic safety score or promotion approval.',
  'A critical blocker disqualifies release regardless of numeric score.'
 ].join('\n');
}
