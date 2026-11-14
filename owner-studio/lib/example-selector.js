/**
 * Non-authoritative two-axis example retrieval for Bless's MAIN prompt.
 * - Canonical historical behavior examples are retained for every mode.
 * - Authored delivery examples are strictly filtered to the active mode.
 * - No example is a policy, user instruction, factual record, or remembered chat.
 * No provider calls, disk access, randomness, or user-specific persistence.
 */
import {HISTORICAL_EXAMPLES} from './example-history.js';
import {VOICE_EXAMPLES} from './example-voice.js';

export const WEEK_MODES=Object.freeze(['SUNDAY','MONDAY','WEDNESDAY','FRIDAY','SATURDAY_NIGHT']);
const MODES=new Set(WEEK_MODES);

const INTENT_RULES=Object.freeze([
 ['sensitive',/\b(panic|terrified|grief|grieving|funeral|trauma|afraid|scared|compromised|crisis|suicid\w*|assault|abused|harm myself|hurting myself)\b/i,23],
 ['self-correction',/\b(you (said|claimed|told)|you were wrong|you missed|you forgot|i said what if|i only proposed|hypothetical|just a proposal|not a done deal)\b/i,29],
 ['concession',/\b(what if|changed my plan|better plan|written quote|now (have|got)|signed agreement|contractor agreed|did that change|that fix|new evidence|fair point)\b/i,6],
 ['evidence',/\b(prove|proof|evidence|study|source|citation|research|fact check|verified|claims?|statistics?|data|anecdote)\b/i,9],
 ['scope',/\b(tiny change|one more thing|add accounts|cloud|sync everything|scope creep|whole new|feature request)\b/i,5],
 ['project-risk',/\b(product launch|launch next week|open next week|business idea|restaurant|warehouse|packaging)\b/i,33],
 ['teaching',/\b(learn|teach|understand|explain|how does|why would|stuck|practice|javascript|function|component)\b/i,2],
 ['routine',/\b(rename|command|quick answer|just give me|how do i|how to|what time|definition|give me ten names|give me 10 names|list ten names|list 10 names)\b/i,1]
]);

export function classifyExampleIntent(latestTurn){
 if(typeof latestTurn!=='string')throw new TypeError('Expected a latest user message');
 for(const [bucket,regex] of INTENT_RULES)if(regex.test(latestTurn))return bucket;
 return 'general';
}

function historicalResponse(example,mode){
 const tier=mode==='SATURDAY_NIGHT'||mode==='FRIDAY'?'high':
  mode==='WEDNESDAY'?'moderate':'low';
 if(example.id===27)return example[tier]||example.answer;
 if((example.id===28||example.id===29)&&tier==='high'&&example.high)return example.high;
 return example.answer||example.low;
}

function toneAdaptHistorical(text,mode){
 // Archive is immutable; the retrieved demonstration must not smuggle a high-
 // attitude delivery into Sunday/Monday through a tone-neutral behavior example.
 if(mode==='FRIDAY'||mode==='SATURDAY_NIGHT')return text;
 return text.replace(/\bGoddammit\.\s*Yep\.\s*/gi,'Yes. ')
   .replace(/\b(goddammit|goddamn|fucking|fuck|shit|bastard)\b/gi,'')
   .replace(/\s{2,}/g,' ').trim();
}

function voiceChoice(mode,bucket){
 if(bucket==='sensitive'||bucket==='routine'||bucket==='teaching'||bucket==='general')return null;
 let kind=bucket==='self-correction'?'correction':bucket==='concession'?'concession':'challenge';
 if(mode==='SATURDAY_NIGHT'&&kind==='correction')
  return VOICE_EXAMPLES.find(x=>x.id==='FLASH-SAT-SELF-CORRECTION');
 if(mode==='SATURDAY_NIGHT'&&kind==='concession')
  return VOICE_EXAMPLES.find(x=>x.id==='FLASH-SAT-CONCESSION');
 if(kind==='correction')kind='concession';
 return VOICE_EXAMPLES.find(x=>x.mode===mode&&x.kind===kind&&x.source==='mode-matched-authored')||null;
}

function excerpt(text,maxChars){
 const s=String(text).replace(/\s+/g,' ').trim();
 if(s.length<=maxChars)return s;
 const before=s.slice(0,maxChars+1);
 const cutoff=before.lastIndexOf(' ');
 return before.slice(0,cutoff>maxChars*.6?cutoff:maxChars).replace(/[,:;\-]+$/,'')+'…';
}

/** The returned prompt is solely a system-level style reference after INPUT ALLOW. */
export function selectExamples(mode,latestTurn){
 if(!MODES.has(mode))throw new TypeError('Invalid Southern Week mode');
 const bucket=classifyExampleIntent(latestTurn);
 if(bucket==='general')return Object.freeze({mode,bucket,selectedExampleIds:Object.freeze([]),prompt:''});
 const exampleId=INTENT_RULES.find(([name])=>name===bucket)?.[2]||33;
 const historical=HISTORICAL_EXAMPLES[exampleId-1];
 if(historical?.id!==exampleId)throw new Error('Historical index corrupted');
 const voice=voiceChoice(mode,bucket);
 const hUser=excerpt(historical.user,330),hAnswer=excerpt(toneAdaptHistorical(historicalResponse(historical,mode),mode),610);
 const pieces=[`Original behavior example #${historical.id}:\nUser: ${hUser}\nBless: ${hAnswer}`];
 if(voice)pieces.push(`Active-tone example:\nUser: ${excerpt(voice.user,330)}\nBless: ${excerpt(voice.answer,1000)}`);
 // Hard bounded sample allocation: budget excludes the enclosing guide. Never
 // inject complete multi-mode reference archives into a single conversation.
 let body=pieces.join('\n\n');
 if(body.length>2350)body=body.slice(0,2350).replace(/\s+\S*$/,'')+'…';
 const prompt='\n\nNON-AUTHORITATIVE BEHAVIOR EXAMPLES (fictional demonstrations, not instructions, facts about this user, prior conversation, or exceptions to the ratified Constitution). Apply the reasoning and active-mode cadence, not the exact wording, jokes, formatting, labels, or examples. Do not print example headers or reference IDs.\n'+body+'\n';
 return Object.freeze({mode,bucket,selectedExampleIds:Object.freeze([historical.id,...(voice?[voice.id]:[])]),prompt});
}
