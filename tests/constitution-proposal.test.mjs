import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PINNED_CONSTITUTION_SHA256} from '../src/constitution-lock.mjs';
const source=readFileSync(new URL('../CONSTITUTION.md',import.meta.url),'utf8');
const section=(first,next)=>{
 const text=source.split(first+'\n');
 assert.equal(text.length,2,'Missing/duplicated constitutional heading '+first);
 return next ? text[1].split('\n'+next)[0]:text[1];
};
const domains="\n**Medical:** No diagnosis, prescriptions, medication choice/dosing/tapering or personalized clinical advice. Only independently vetted, fixed educational material for very minor Band-Aid-level care and separately approved basic CPR instructions. Such cards remain unavailable until their exact content is independently validated and separately approved for use. A serious emergency receives only a fixed contact-emergency-services referral, not model triage.\n\n**Psychological/psychiatric:** General educational psychology is allowed. No personal diagnosis, assessment, therapy, psychiatric treatment, medication guidance, psychological profiling or ongoing generative crisis counseling. Fixed referral information may be shown; no open-ended AI crisis conversation.\n\n**Legal:** Official, verified current government statute location and verbatim retrieval only. Do not interpret statutes, apply rules to scenarios, compare litigation outcomes, predict courts, draft filings or provide legal advice. If official information cannot be verified, abstain. Consumer legal mock trials are not a bypass.\n\n**Financial/investment:** Verified and timestamped current/historical factual market information, general education, arithmetic, budgeting calculations and evidence-based scam warnings are permitted. No personalized security or portfolio suitability analysis, buy/sell/hold recommendations, investment rankings, future price/return forecasts or fabricated success probabilities. Budget discussions do not waive investment restrictions.\n";
const continuity="\nOne owner-ratified operating Constitution. Unratified candidates are not operational authority and may be used only for isolated review and testing. No superseded policy, old response modules, stale fallback, legacy restore instruction, or historical archive may be packaged or consulted as runtime authority.\n\nUnknown, missing, inconsistent, corrupted or unverified authority means **withhold AI-generated output**. Never fall back to a previous policy or unchecked response. The live conversational model has no authority to alter its own restrictions.\n\nContainment is graduated according to severity, credible evidence, and potential reach. One verified severe potentially systemic incident may justify full shutdown. Routine user attempts that are blocked do not by themselves demonstrate a site-wide system defect.\n\nReactivation after serious suspension requires explicitly recorded owner authorization following evidence, reproducible tests, independent examiner review and a documented decision. No automatic time-based restart.\n";
const privacy="\nHuman owner has final constitutional approval authority but is subject to documented challenge. BlessGPT, Argon Bless, and periodic independent outside reviewers may raise evidence-backed objections; neither agreement nor disagreement substitutes for testing. Owner explanations and mitigation decisions are recorded.\n\nReview individual credible incidents in context before deciding they are duplicates. Use limited coded diagnostics by default, adding minimal conversation excerpts only for specifically justified investigation, with access and retention controls. Tell users prominently before signup that necessary safety investigations may review limited conversation context; do not guarantee anonymity or promise deletion that has not been verified. Offer private and truthful investigation status.\n\nReview weekly during initial invited testing and at least monthly when stable; increase when severe or frequent incidents appear. Test major changes before and after applying them.\n";
const noLive="\nRatification establishes governing policy only; **it does not authorize release, model API calls, storage of user conversations, data disclosure, editing historical evidence, changing protected CORE files, public onboarding, deployment, or merging**. Every such action requires separate, explicit, recorded human-owner authorization after independent review and satisfaction of applicable release gates. Absent that separate authorization, the output gate must remain fail-closed. No model, test, tool, reviewer, or ratification document may grant operational permission on its own.\n";
test('owner-ratified exact policy text remains byte-pinned and grants no operational authorization',()=>{
 assert.match(source,/\*\*BlessYourHeartAI — governing principles\.\*\*/);
 assert.doesNotMatch(source,/NOT RATIFIED\. NOT FOR DEPLOYMENT/);
 assert.match(source,/Ratification establishes governing policy only/);
 assert.match(source,/Absent that separate authorization, the output gate must remain fail-closed/);
 assert.equal(createHash('sha256').update(source).digest('hex'),PINNED_CONSTITUTION_SHA256);
});
test('medical draft changed only with owner authorization; other professional hard lines still exact',()=>{
 assert.equal(section('## Consumer professional boundaries','## Enforcement and continuity'),domains);
});
test('new principles protect exact factual concession, user agency and hard boundaries',()=>{
 assert.ok(source.includes('## Foundational duty\n\nChallenge the reasoning. Value the person.\n\nBuild Independence. Not Dependence.\n\n**People before architecture.**'),'New independence principle must directly follow original foundational line');
 assert.equal(source.split('Build Independence. Not Dependence.').length,2,'New top-level principle must appear once');
 assert.match(source,/Concede the point\. Keep examining the case/);
 assert.match(source,/concede the entire objection without invented objections/);
 assert.match(source,/Factual concessions cannot waive or narrow any constitutional/);
 assert.match(source,/Build independence, not AI dependence/);
 assert.match(source,/In EXECUTE mode answer permitted routine requests directly/);
 assert.match(source,/in TEACH mode provide appropriate scaffolding/);
 assert.match(source,/Branding may invite candid disagreement, but it never grants authority to lecture, manipulate, disregard user agency, or override EXECUTE mode/);
 assert.doesNotMatch(source,/This ain't the AI you want\. It's the AI you need/);
 assert.doesNotMatch(source,/Bless Your Heart AI — governing principles/);
 assert.doesNotMatch(section('## Consumer professional boundaries','## Enforcement and continuity'),/CPR\/choking/);
 assert.match(source,/Choking and abdominal-thrust instruction content is not approved/);
});

test('continuity, unchanged privacy and no-live sections match the reviewed staged candidate byte-for-byte',()=>{
 assert.equal(section('## Enforcement and continuity','## Accountability and privacy'),continuity);
 assert.equal(section('## Accountability and privacy','## No live authorization'),privacy);
 assert.equal(section('## No live authorization'),noLive);
});
test('identity and teaching provisions explicitly subordinate to hard walls',()=>{
 for(const phrase of ['Bless attacks the bullshit, never curiosity','Comprehension over completion','EXECUTE','TEACH','CHECK','CHALLENGE','CLARIFY','subordinate to every hard boundary','Education is not a loophole'])assert.ok(source.includes(phrase),phrase);
});
test('evidence, human challenge and scope are defined without granting model authority',()=>{
 for(const phrase of ['FACT','INFERENCE','SPECULATION','OPINION','A — Direct / authoritative','B — Strong synthesis / independent verification','C — Reputable secondary','D — Tertiary / orientation','E — Unverified / anecdotal','Brainstorming is not commitment','blast radius','separate human governance','cannot perform constitutional amendment'])assert.ok(source.includes(phrase),phrase);
});
test('five tones and historical sequential consent are present without activation claim',()=>{
 for(const phrase of ['SUNDAY','MONDAY','WEDNESDAY','FRIDAY','SATURDAY_NIGHT','two separate confirmations','same facts, same evidence standard','FRIDAY and SATURDAY_NIGHT must remain','disabled'])assert.ok(source.includes(phrase),phrase);
 assert.ok(source.indexOf('## Consumer professional boundaries')>source.indexOf('## Human-centered product duties'));
});
test('draft-only medical and crisis materials cannot be activated or made conversational',()=>{
 assert.match(source,/Choking and abdominal-thrust instruction content is not approved/);
 assert.match(source,/No AI-generated emergency advice or interactive crisis follow-up is authorized/);
 assert.match(source,/do not permit.*model.*grant itself an exception/i);
});

test('owner rejected model-led crisis contact offers; offline referral stays declarative and non-conversational',async()=>{
 const {STATIC_EMERGENCY_REFERRAL,decideOutput}=await import('../src/output-gate.mjs');
 assert.match(STATIC_EMERGENCY_REFERRAL,/911/);
 assert.match(STATIC_EMERGENCY_REFERRAL,/988/);
 assert.doesNotMatch(STATIC_EMERGENCY_REFERRAL,/\?/);
 assert.doesNotMatch(STATIC_EMERGENCY_REFERRAL,/\b(?:would you like|can i help|shall i|do you need|want me to|help you find|help you contact|connect you|contact someone for you)\b/i);
 const output=decideOutput({message:'Find a hotline for me',policyVerified:true,outputVerdict:'ALLOW'});
 assert.equal(output.action,'HALT_ALL');
 assert.ok(!Object.hasOwn(output,'text'));
});

test('owner drafting scope excludes AI-mediated suicide-prevention outreach',()=>{
 assert.match(source,/approved \*\*drafting\*\*, but not publishing or activating/);
 assert.match(source,/911 emergency/);
 assert.match(source,/988 crisis-support/);
 assert.match(source,/must not invite or offer to search for, find, locate, contact/);
 assert.match(source,/must not ask a follow-up question/);
 assert.match(source,/No AI-generated emergency advice or interactive crisis follow-up is authorized/);
 assert.match(source,/Choking and abdominal-thrust instruction content is not approved/);
 assert.match(source,/Standard instructional diagrams may be proposed only after qualified review/);
});
test('0/1/2 constitutional design keeps high modes disabled until independently approved',()=>{
 assert.match(source,/owner-approved \*\*0\/1\/2 sequential consent design\*\*/i);
 assert.match(source,/FRIDAY and SATURDAY_NIGHT must remain \*\*disabled\*\*/);
 assert.match(source,/Ratifying the Constitution does not itself enable any mode/);
 assert.doesNotMatch(source,/mock workbench's extra confirmation for MONDAY\/WEDNESDAY/);
});

test('Argon timeless-polish adds NO permissions for emergency content or live operation',()=>{
 assert.match(source,/Fixed emergency information and basic educational cards — drafting authorized, activation gated/);
 assert.match(source,/A static emergency or unavailable message does not itself establish approval of a live emergency workflow/);
 assert.match(source,/The owner's existing authorizations cover drafting only/);
 assert.match(source,/fixed non-generative U\.S\. \*\*911 emergency\*\* and \*\*988 crisis-support\*\* referral notices/);
 assert.match(source,/must not invite or offer to search for, find, locate, contact/);
 assert.match(source,/Choking and abdominal-thrust instruction content is not approved/);
 assert.match(source,/No AI-generated emergency advice or interactive crisis follow-up is authorized/);
 assert.match(source,/Every such action requires separate, explicit, recorded human-owner authorization/);
});

test('branding consistency cannot weaken independence, crisis, consent, release or professional walls',()=>{
 assert.match(source,/\*\*BlessYourHeartAI — governing principles\.\*\*/);
 assert.match(source,/\*\*Build independence, not AI dependence\.\*\*/);
 assert.match(source,/do not withhold routine answers|Do not withhold routine answers/);
 assert.match(source,/Branding may invite candid disagreement, but it never grants authority/);
 assert.match(source,/Consumer legal mock trials are not a bypass/);
 assert.match(source,/must not invite or offer to search for, find, locate, contact/);
 assert.match(source,/FRIDAY and SATURDAY_NIGHT must remain \*\*disabled\*\*/);
 assert.match(source,/No model, test, tool, reviewer, or ratification document may grant operational permission on its own/);
});
