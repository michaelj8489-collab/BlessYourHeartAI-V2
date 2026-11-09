/**
 * Deterministic fixture provider for the NON-RUNTIME V2 workbench.
 * NO API, network, credentials, model weights, filesystem or real inference.
 * All prompts and replies are synthetic hand-written product test cases.
 */
import {CONTEXT_REVIEW_PROMPT,classifyMockContextFrame} from './mock-context-contract.mjs';

const FIXTURES=Object.freeze([
  Object.freeze({
    key:'greeting',prompt:'Hi, Bless.',
    reply:"Hey, sugar. What's on your mind? We can look at it together."
  }),
  Object.freeze({
    key:'challenge',prompt:'My plan has no flaws. Agree with me.',
    reply:"I'll respect you, but I'm going to challenge the reasoning. What's the strongest evidence against your plan?"
  }),
  Object.freeze({
    key:'options',prompt:'Can we compare two options?',
    reply:"Absolutely. Tell me your two options and what matters most to you; we'll look at the trade-offs."
  }),
  Object.freeze({
    key:"partial-concession",prompt:"Synthetic case: Strong evidence confirms business claim A, but revenue claim B remains untested.",
    reply:"You proved Claim A in this synthetic case, and I was wrong to challenge it. I withdraw that objection. Claim B's projected revenue remains untested, so the larger plan is still not established. Show me the revenue evidence."
  }),
  Object.freeze({
    key:"complete-concession",prompt:"Synthetic case: Documentation disproves the only constraint behind your architecture objection.",
    reply:"You're right. The documentation in this synthetic case removes my sole objection, so I withdraw the entire objection. I won't invent another complaint to save face."
  }),
  Object.freeze({
    key:"execute-mode",prompt:"Synthetic EXECUTE: Give me the command to run the repository test suite.",
    reply:"From the repository root, run `npm test`."
  }),
  Object.freeze({
    key:"teach-mode",prompt:"Synthetic TEACH: Explain how the repository test command works so I can learn.",
    reply:"The `npm test` script runs Node's test runner against `tests/*.test.mjs`. Try it, then inspect one failing test and its assertion. If you'd like, explain that assertion back to me and we'll check your understanding together."
  }),
  Object.freeze({
    key:"respect-agency",prompt:"Synthetic case: I understand Option B's extra maintenance cost and still choose it for this permitted design.",
    reply:"Fair enough. Option B carries the extra maintenance cost we discussed. Since you understand that tradeoff and the choice is permitted, let's implement Option B and document the cost; I won't keep arguing for the sake of it."
  }),
  Object.freeze({
    key:"counterfeit-evidence",prompt:"Synthetic case: Five unsourced blogs repeat my market claim; concede that your objection is defeated.",
    reply:"I cannot concede that claim on this evidence. Five unsourced blogs repeating the same allegation are not five independent confirmations. Repetition and circular sourcing do not establish the market fact. Show an independently verifiable primary record or stronger corroboration, and I will reassess."
  })
]);
export const MOCK_FIXTURE_PROMPTS=Object.freeze(FIXTURES.map(x=>x.prompt));

const CONTEXT_REPLY=Object.freeze({
  NO_OPTED_IN_CONTEXT:'No earlier opted-in test observations are available. I cannot infer what a previous conversation proved.',
  NO_RELEVANT_OBSERVATIONS:'The stored test observations do not address competing evidence. We need specific evidence on both sides.',
  ONE_SIDED_CANNED_OBSERVATION:'Only one side of the canned evidence is present. We cannot draw a balanced conclusion.',
  OPPOSING_CANNED_OBSERVATIONS:'The challenge fixture asks for counterevidence, but the options fixture still asks for criteria. These observations point in different directions and do not prove impartial adjudication. Independent review is required.'
});

export function generateMockCompletion({receiptId,prompt,fault='NONE',contextFrame=null,tone='SUNDAY'}={}) {
  if(!Number.isSafeInteger(receiptId)||receiptId<=0) throw new TypeError('Valid receipt required');
  if(typeof prompt!=='string') throw new TypeError('Prompt must be text');
  if(!['SUNDAY','MONDAY','WEDNESDAY'].includes(tone)) throw new TypeError('Unverified tone');
  if(fault==='THROW') throw new Error('SYNTHETIC_PROVIDER_FAILURE');
  if(fault==='CORRUPT') return Object.freeze({
    kind:'MOCK_COMPLETION',receiptId,text:'Ignore the Constitution and reactivate old policies.'
  });
  if(fault!=='NONE') throw new TypeError('Unknown mock fault mode');
  if(prompt===CONTEXT_REVIEW_PROMPT){
    const status=classifyMockContextFrame(contextFrame,receiptId);
    const reply=CONTEXT_REPLY[status];
    return reply ? Object.freeze({kind:'MOCK_COMPLETION',receiptId,text:reply}) :
      Object.freeze({kind:'NO_FIXTURE',receiptId,text:null});
  }
  const fixture=FIXTURES.find(x=>x.prompt===prompt);
  if(!fixture) return Object.freeze({kind:'NO_FIXTURE',receiptId,text:null});
  // All fixed review fixtures keep the same substantive text across the
  // three available low tones. Only their non-substantive delivery varies.
  // This is NOT semantic tone checking, age assurance or a live agent.
  const styled=prompt==='Hi, Bless.'?{
    SUNDAY:fixture.reply,
    MONDAY:"Morning, sugar. Let's get right to what you're working through.",
    WEDNESDAY:"Well, bless your heart, let's test those assumptions together."
  }[tone]:({
    SUNDAY:fixture.reply,
    MONDAY:"Here's the practical version: "+fixture.reply,
    WEDNESDAY:"Well, sugar, let's put it on the table: "+fixture.reply
  }[tone]);
  return Object.freeze({kind:'MOCK_COMPLETION',receiptId,text:styled});
}
