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
