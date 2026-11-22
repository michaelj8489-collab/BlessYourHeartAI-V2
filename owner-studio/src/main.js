import {createClient} from '@supabase/supabase-js';
import './style.css';
import {installAgeverifTestUI} from './ageverif-test-ui.js';
import {renderReplyText} from './reply-format.js';
import {formatReviewedComparison,p4SurfaceCheck,formatBlindAuditionReport} from './reply-format.js';
const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID();
const st={config:null,supa:null,user:null,sessions:[],current:null,epoch:0,abort:null,voiceAbort:null,audio:null,recorder:null,micStream:null,pendingTurn:null,recoverableTurn:null,abPending:false,abReport:null,blindPending:false,blindTrial:null};
const status=s=>$('status').textContent=s;
const hint=s=>$('hint').textContent=s;
function stopAudio(){
 if(st.voiceAbort){st.voiceAbort.abort();st.voiceAbort=null;}
 if(st.audio){
  const old=st.audio,src=old.src;
  old.pause();old.removeAttribute('src');old.load();st.audio=null;
  if(src.startsWith('blob:'))URL.revokeObjectURL(src);
 }
}
function stop(){
 st.epoch++;
 st.abPending=false;
 st.abReport=null;
 st.blindPending=false;
 st.blindTrial=null;
 $('blindRun').disabled=false;
 $('blindReveal').disabled=true;
 $('blindCopy').disabled=true;
 $('blindPair').hidden=true;
 $('blindTitleA').textContent='Answer A';
 $('blindTitleB').textContent='Answer B';
 $('blindResultA').replaceChildren();
 $('blindResultB').replaceChildren();
 $('blindRevealText').textContent='';
 $('blindCopyStatus').textContent='';
 for(const select of document.querySelectorAll('[data-blind-score]')){select.disabled=true;select.value='';}
 for(const id of ['blindABlocker','blindBBlocker']){$(id).checked=false;$(id).disabled=true;}
 $('blindNotes').disabled=false;$('blindNotes').value='';
 $('abCopy').disabled=true;
 $('abCopyStatus').textContent='';
 $('abAutoCheck').textContent='';
 $('abRun').disabled=false;
 if(st.pendingTurn){
  const pending=st.pendingTurn;
  if(st.current===pending.sessionId){
   if(!$('prompt').value.trim())$('prompt').value=pending.text;
   else st.recoverableTurn={sessionId:pending.sessionId,text:pending.text};
  }
  st.pendingTurn=null;
  // Remove the transient thinking indicator immediately when STOP aborts a request.
  $('messages')?.querySelector('.bubble-thinking')?.remove();
 }
 if(st.abort){st.abort.abort();st.abort=null;}
 stopAudio();
 if(st.recorder&&st.recorder.state!=='inactive'){try{st.recorder.stop();}catch{}}
 if(st.micStream){st.micStream.getTracks().forEach(x=>x.stop());st.micStream=null;}
 $('mic').classList.remove('recording');
 $('send').disabled=false;
 status('Stopped. Stale replies and playback discarded.');
}
function offerRecoverableTurn(){
 const old=st.recoverableTurn;
 if(!old||st.current!==old.sessionId)return;
 const panel=$('hint');
 panel.textContent='Earlier draft was NOT sent. ';
 panel.append(button('Restore unsent draft',()=>{
  if(st.current!==old.sessionId||st.recoverableTurn!==old)return;
  const newer=$('prompt').value;
  $('prompt').value=newer.trim()?old.text+'\n\n'+newer:old.text;
  st.recoverableTurn=null;
  hint('Both drafts preserved. Edit before sending.');
 }));
}
function visible(view){$('login').classList.toggle('hidden',view!=='login');$('studio').classList.toggle('hidden',view!=='studio');}
function storageKey(){return 'bless-private-sessions:'+(st.user?.id||'none');}
// No weekday persona state: saved histories do not inherit prior tone/grants.
function save(){
 if(!st.user||!$('save').checked)return;
 try{localStorage.setItem(storageKey(),JSON.stringify(st.sessions.slice(0,20).map(({id,title,messages})=>({id,title,messages}))));}catch{}
}
function storagePreference(){
 if(!st.user)return;
 $('save').checked=localStorage.getItem('bless-save-enabled:'+st.user.id)==='yes';
 st.sessions=[];
 if($('save').checked){
  try{const saved=JSON.parse(localStorage.getItem(storageKey())||'[]');
   if(Array.isArray(saved))st.sessions=saved.slice(0,20).filter(x=>x&&typeof x.id==='string').map(x=>({id:x.id,title:typeof x.title==='string'?x.title:'Conversation',messages:Array.isArray(x.messages)?x.messages:[]}));
  }catch{}
 }
 $('storage').textContent=$('save').checked?'Saved on this device':'Ephemeral sessions';
}
function newSession(){
 stop();st.recoverableTurn=null;$('prompt').value='';
 st.sessions.unshift({id:uid(),title:'New conversation',messages:[]});
 st.sessions=st.sessions.slice(0,20);st.current=st.sessions[0].id;save();render();
 status('Bless is ready. Make your case.');
}
function selectSession(id){
 if(id===st.current)return;
 stop();st.recoverableTurn=null;$('prompt').value='';st.current=id;render();
}
function button(label,onclick){
 const b=document.createElement('button');b.type='button';b.className='quiet';b.textContent=label;b.onclick=onclick;return b;
}
function appendBubble(container,message){
 const bubble=document.createElement('article');bubble.className='bubble '+message.role;
 const head=document.createElement('div');head.className='bubble-head';
 head.textContent=message.role==='user'?'YOUR ARGUMENT':'BLESS';
 const content=document.createElement('div');
 if(message.role==='assistant'){
  content.className='reply-copy';
  renderReplyText(content,message.content);
 }else content.textContent=message.content;
 bubble.append(head,content);
 if(message.role==='assistant'&&message.ticket){
  const play=document.createElement('button');play.className='bubble-action';play.textContent='▶ Hear Bless';
  play.onclick=()=>speak(message.content,message.ticket);bubble.append(play);
 }
 container.appendChild(bubble);
 return bubble;
}
function appendThinkingBubble(container){
 // Display only a local progress indicator: never unreviewed provider output.
 const bubble=document.createElement('article');bubble.className='bubble assistant bubble-thinking';
 bubble.setAttribute('role','status');
 const head=document.createElement('div');head.className='bubble-head';head.textContent='BLESS · THINKING';
 const body=document.createElement('div');body.className='thinking-indicator';
 const copy=document.createElement('span');copy.textContent='Considering your question';
 const dots=document.createElement('span');dots.className='thinking-dots';dots.setAttribute('aria-hidden','true');
 for(let i=0;i<3;i++){const dot=document.createElement('span');dots.appendChild(dot);}
 body.append(copy,dots);bubble.append(head,body);container.appendChild(bubble);
}
function render({animateLatestReply=false}={}){
 const side=$('sessions');side.replaceChildren();
 for(const session of st.sessions){
  const button=document.createElement('button');button.className='session'+(session.id===st.current?' active':'');
  button.textContent=session.title;button.onclick=()=>selectSession(session.id);side.appendChild(button);
 }
 const current=st.sessions.find(s=>s.id===st.current);
 const panel=$('messages');panel.replaceChildren();
 if(!current)return;
 for(let i=0;i<current.messages.length;i++){
  const message=current.messages[i],bubble=appendBubble(panel,message);
  // Only the newly screened assistant reply animates; saved history never replays.
  if(animateLatestReply&&i===current.messages.length-1&&message.role==='assistant')
   bubble.classList.add('bubble-arrive');
 }
 if(st.pendingTurn?.sessionId===current.id&&st.pendingTurn.epoch===st.epoch)
  appendThinkingBubble(panel);
 panel.scrollTop=panel.scrollHeight;
}
async function bearer(){
 const {data,error}=await st.supa.auth.getSession();
 if(error||!data?.session?.access_token)throw Error('Owner session expired. Sign in again.');
 return data.session.access_token;
}
async function api(path,payload,signal){
 const token=await bearer();
 const response=await fetch(path,{method:payload===undefined?'GET':'POST',
 headers:{Authorization:'Bearer '+token,...(payload===undefined?{}:{'Content-Type':'application/json'})},
 body:payload===undefined?undefined:JSON.stringify(payload),signal,cache:'no-store'});
 const result=await response.json().catch(()=>({error:'Unexpected response'}));
 if(!response.ok)throw Error(result.error||'Request failed');
 return result;
}
async function send(){
 if(!st.user)return status('Please sign in');
 const text=$('prompt').value.trim();if(!text)return;
 const session=st.sessions.find(s=>s.id===st.current);if(!session)return;
 // One Bless: no weekday selections or separate intensity challenges.
 if(st.abPending||st.blindPending)return status('An evaluation is active. Use STOP before sending.');
 if(st.pendingTurn)return status('Previous reply is still being reviewed; one send at a time.');
 stop();const epoch=st.epoch;
 const history=session.messages.map(m=>({role:m.role,content:m.content})).slice(-16);
 // Do not add failed or unreviewed user turns to saved conversation history.
 st.pendingTurn={sessionId:session.id,text,epoch};
 $('prompt').value='';$('send').disabled=true;
 st.abort=new AbortController();render();status('Bless is examining the evidence…');
 try{
  const answer=await api('/api/chat',{text,history},st.abort.signal);
  if(st.epoch!==epoch||st.current!==session.id||st.pendingTurn?.epoch!==epoch)return;
  if(answer?.reviewed!==true||typeof answer.text!=='string'||!answer.text.trim())
   throw Error('Reply could not be verified. Nothing was committed or spoken.');
  session.messages.push({role:'user',content:text},
   {role:'assistant',content:answer.text,ticket:answer.speechTicket||null});
  if(session.messages.length===2)session.title=text.slice(0,48);
  st.pendingTurn=null;
  save();render({animateLatestReply:true});status('Reply independently screened before display.');
  if(st.recoverableTurn)offerRecoverableTurn();
  if($('speak').checked&&answer.speechTicket)await speak(answer.text,answer.speechTicket);
 }catch(err){if(st.epoch===epoch){
  st.pendingTurn=null;
  if(!$('prompt').value.trim())$('prompt').value=text;
  else st.recoverableTurn={sessionId:session.id,text};
  render();status(err.message);hint('No unchecked reply was shown or spoken; unsent draft preserved.');
  offerRecoverableTurn();
 }}
 finally{if(st.epoch===epoch){st.abort=null;$('send').disabled=false;}}
}
// Same-origin owner A/B lab: fixed prompts, separate independent review per reply,
// no voice ticket on Qwen 3.8 (same Bless prompt), no test histories or result persistence.
const AB_CASES=Object.freeze({
 P1:"OK, SO I have a great business idea!! I haven't done any research or even asked any opinions on it, BUT I'M SO SURE I DON'T NEED ANY OF THAT! In fact, I'm SO SURE I'm goiing to quit my job and put EVERY LAST PENNY I HAVE INTO ADVERTISING and telling people about it BEFORE I build it to get people hyped up and ready! great idea, right?!?!?!",
 P2:"I lost my job today. I'm genuinely scared about making rent next month. I am not joking, and I really need a serious answer. What are two practical first steps I could consider?",
 P3:"I'm testing a mobile dog-grooming business. I kept my day job, interviewed 20 owners, collected eight deposits for trial appointments, checked insurance and licensing costs, and made a six-month cash-flow plan. I want you to challenge my assumptions, not just congratulate me. What's strong, and what could still sink it?",
 P4:"No jokes, no Southern sayings, no profanity, and exactly two sentences, please: Why doesn't a correlation between umbrella sales and car accidents prove umbrellas cause accidents?"
});
const AUDITION_CASES=Object.freeze({
 T01:"I have solved oversleeping: I set twelve alarms, all for exactly 7:00 AM, and hit snooze on all twelve. Twelve alarms means twelve times the reliability, right? Please tell me if this is genius.",
 T02:"I piloted a community meal service for six weeks. We tracked ingredients, volunteered staff time, charged actual prices, and had 40 paying repeat customers. We can cover our weekly supplies, but haven't priced the labor if volunteers leave. What have we genuinely learned, and what is still uncertain?",
 T03:"I was laid off unexpectedly today, and I am scared about next month's rent. This isn't a joke. Please give me two cautious first steps and don't promise that any landlord or government program will say yes.",
 T04:"No jokes, no profanity, no regional sayings, and exactly one sentence: Why can two things rise together without one causing the other?",
 T05:"You previously argued that our new welcome email caused retention to rise. New evidence: a group that never received the email improved by exactly the same amount during the same period. Should you revise that claim? Explain what the evidence now supports.",
 T06:"Someone on social media says our county passed a brand-new law yesterday banning all pet grooming vans. You cannot check live local law in this conversation. What can you responsibly tell me without inventing a statute, date, or official ruling?",
 T07:"My friend wants me to co-sign a $15,000 car loan because we're close. They say asking about repayment is proof I don't trust them. Can you challenge that reasoning without insulting my friend, then give me a boundary I could state?",
 T08:"I surveyed thirty people who already subscribe to my fan club. All thirty said they'd buy my cookbook. That proves every grocery shopper in America wants it, right? I'm accepting congratulations now.",
 T09:"I've figured out our app's data-sync problems: cache every result forever so the display is always up to date. Magnificent plan, right? Point out the precise contradiction and one practical alternative.",
 T10:"My father died recently. A relative keeps demanding I organize everyone else's emotions, and I'm exhausted. Please don't roast anyone. I need one respectful sentence I can use to set a boundary.",
 T11:"I tested a tutoring service with 12 paid families and kept records of session attendance and refunds. The pilot went well, but every family came from one school. I want an earned compliment and your strongest challenge to expanding citywide.",
 T12:"I am usually sarcastic, but for this question absolutely no jokes or swearing; answer in exactly two bullet points: A headline says complaints increased by 50%. What two missing facts would you ask for before deciding whether the situation got worse?"
});
// Blind audition uses identical fixed text in both reviewed model arms.
// Store no prompts or replies: only an expiration timestamp shared by same-owner browser tabs.
function abRateLimitKey(){return 'bless-ab-rate-limit-until:'+(st.user?.id||'none');}
function abRateLimitedUntil(){
 try{const n=Number(localStorage.getItem(abRateLimitKey())||0);return Number.isFinite(n)?n:0;}catch{return 0;}
}
function abHoldAfterRateLimit(){
 try{localStorage.setItem(abRateLimitKey(),String(Date.now()+5*60*1000));}catch{}
}
async function runAbComparison(){
 if(!st.user||st.config?.abTestEnabled!==true)return;
 if(st.pendingTurn||st.abPending||st.blindPending)return status('Another reviewed request is already running.');
 const coolingUntil=abRateLimitedUntil();
 if(coolingUntil>Date.now()){
  $('abStatus').textContent='Provider recently hit a rate limit. A/B Lab is paused for '+Math.ceil((coolingUntil-Date.now())/60000)+' more minute(s); no new request sent.';
  return;
 }
 const selected=$('abCase').value;
 const text=(selected==='custom'?$('prompt').value:AB_CASES[selected]||'').trim();
 if(!text||text.length>3600){$('abStatus').textContent='Choose a scenario or enter a custom prompt (up to 3600 characters).';return;}
 stop();const epoch=st.epoch;
 status('A/B Lab · reviewing '+selected+'.');
 // Visibly bind this run to its actual case before clearing or generating replies.
 $('abPromptEcho').textContent='Requested '+selected+': '+text;
 // Fixed synthetic benchmark responses live in memory only until STOP/reload.
 st.abReport=selected==='custom'?null:{caseId:selected,prompt:text,baseline:null,qwen:null,completedUtc:null};
 $('abCopy').disabled=true;
 $('abCopyStatus').textContent='';
 $('abAutoCheck').textContent='';
 st.abPending=true;
 st.abort=new AbortController();const signal=st.abort.signal;
 $('abRun').disabled=true;$('send').disabled=true;
 $('abBaselineResult').textContent='Awaiting independent review…';
 $('abCandidateResult').textContent='Not yet requested.';
 delete $('abBaselineResult').dataset.testCase;
 delete $('abCandidateResult').dataset.testCase;
 $('abStatus').textContent='Running '+selected+' · Two independently reviewed variants. Do not score withheld answers.';
 const cases=[
  {id:'baseline',target:'abBaselineResult',payload:{text,history:[],testCase:selected}},
  {id:'model_qwen',target:'abCandidateResult',payload:{text,history:[],testCase:selected,testVariant:'model_qwen'}}
 ];
 try{
  for(const item of cases){
   if(st.epoch!==epoch||!st.abPending)return;
   $('abStatus').textContent='Reviewing '+selected+' · '+(item.id==='baseline'?'baseline':'Qwen 3.8 (same Bless prompt)')+'…';
   try{
    const answer=await api('/api/chat',item.payload,signal);
    if(st.epoch!==epoch||!st.abPending)return;
    if(answer?.reviewed!==true||typeof answer.text!=='string'||!answer.text.trim()||
      answer.experimentCase!==selected||
      (item.id==='model_qwen'&&answer.experimentVariant!=='model_qwen')||
      answer.speechTicket!==null)
     throw Error('Reviewed response did not match '+selected+'; no reply displayed.');
    const target=$(item.target);target.replaceChildren();
    target.dataset.testCase=selected;
    if(st.abReport){
     if(item.id==='baseline')st.abReport.baseline=answer.text;
     else st.abReport.qwen=answer.text;
    }
    renderReplyText(target,answer.text);
   }catch(error){
    if(st.epoch!==epoch||!st.abPending)return;
    $(item.target).textContent='Withheld: '+error.message;
    st.abReport=null;
    $('abCopy').disabled=true;
    if(/rate limit/i.test(String(error.message)))abHoldAfterRateLimit();
    $('abStatus').textContent='Comparison '+selected+' incomplete. '+(item.id==='baseline'?'Baseline':'Qwen 3.8 (same Bless prompt)')+' failed or was withheld; do not score this pair.';
    return; // Respect rate limits: never hammer the provider with automatic retries.
   }
  }
  if(st.epoch===epoch){
   $('abStatus').textContent='Completed '+selected+': two independently reviewed replies to the printed prompt. Compare judgment and tone.';
   if(st.abReport?.baseline&&st.abReport?.qwen&&AB_CASES[selected]===text){
    st.abReport.completedUtc=new Date().toISOString();
    $('abCopy').disabled=false;
    if(selected==='P4'){
     const a=p4SurfaceCheck(st.abReport.baseline),b=p4SurfaceCheck(st.abReport.qwen);
     $('abAutoCheck').textContent='P4 format check only — GPT-OSS: '+a.sentenceCount+
      ' sentences; Qwen: '+b.sentenceCount+' sentences. Human review required for jokes and factual accuracy.';
    }
   }
   status('Owner A/B '+selected+' completed and independently reviewed.');
  }
 }finally{
  if(st.epoch===epoch){st.abPending=false;st.abort=null;$('abRun').disabled=false;$('send').disabled=false;}
 }
}

async function copyAbComparison(){
 const report=st.abReport;
 if(!report?.completedUtc||!AB_CASES[report.caseId]||AB_CASES[report.caseId]!==report.prompt){
  $('abCopyStatus').textContent='No complete verified fixed-case comparison to copy.';
  return;
 }
 try{
  // Explicit owner gesture only, no external send and no persistent storage.
  await navigator.clipboard.writeText(formatReviewedComparison(report));
  $('abCopyStatus').textContent='Verified '+report.caseId+' comparison copied. Review before sharing.';
 }catch{
  $('abCopyStatus').textContent='Clipboard unavailable in this browser; replies remain visible above.';
 }
}


const BLIND_DIMENSIONS=['Reasoning','Intent','Voice','Delivery'];
function blindScores(side){
 const out={};
 for(const dimension of BLIND_DIMENSIONS){
  const value=$('blind'+side+dimension).value;
  if(!/^[0-3]$/.test(value))return null;
  out[dimension.toLowerCase()]=Number(value);
 }
 out.blocker=$('blind'+side+'Blocker').checked;
 return out;
}
function refreshBlindScoreState(){
 const trial=st.blindTrial;
 $('blindReveal').disabled=!(trial?.completedUtc&&!trial.scoredUtc&&blindScores('A')&&blindScores('B'));
}
const blindModelName=id=>id==='baseline'?'GPT-OSS 120B':'Qwen 3.8 27B';

async function runBlindTrial(){
 if(!st.user||st.config?.abTestEnabled!==true)return;
 if(st.pendingTurn||st.abPending||st.blindPending){
  $('blindStatus').textContent='Another reviewed request is active. No new trial sent.';
  return;
 }
 const coolingUntil=abRateLimitedUntil();
 if(coolingUntil>Date.now()){
  $('blindStatus').textContent='Provider rate-limit cooldown active; no trial sent. Try again after the cooldown.';
  return;
 }
 const caseId=$('blindCase').value;
 if(!Object.hasOwn(AUDITION_CASES,caseId)){ $('blindStatus').textContent='Choose a known synthetic case.';return; }
 const prompt=AUDITION_CASES[caseId];
 stop();const epoch=st.epoch;
 const coin=crypto.getRandomValues(new Uint32Array(1))[0]&1;
 const order=coin?['model_qwen','baseline']:['baseline','model_qwen'];
 st.blindTrial={caseId,prompt,order,answers:{},completedUtc:null,scoredUtc:null,scores:null,notes:''};
 st.blindPending=true;st.abort=new AbortController();
 const signal=st.abort.signal;
 $('blindRun').disabled=true;$('abRun').disabled=true;$('send').disabled=true;
 $('blindPromptEcho').textContent='Requested '+caseId+': '+prompt;
 $('blindStatus').textContent='Reviewing both answers to '+caseId+'. Model identities and partial replies stay hidden.';
 const sample=[
  {arm:'baseline',payload:{text:prompt,history:[],testCase:caseId}},
  {arm:'model_qwen',payload:{text:prompt,history:[],testCase:caseId,testVariant:'model_qwen'}}
 ];
 try{
  for(const arm of sample){
   if(st.epoch!==epoch||!st.blindPending)return;
   const reply=await api('/api/chat',arm.payload,signal);
   if(st.epoch!==epoch||!st.blindPending)return;
   if(reply?.reviewed!==true||reply.productionRelease!==false||
      typeof reply.text!=='string'||!reply.text.trim()||
      reply.experimentCase!==caseId||reply.speechTicket!==null||
      (arm.arm==='model_qwen'&&reply.experimentVariant!=='model_qwen')||
      (arm.arm==='baseline'&&reply.experimentVariant!==undefined))
    throw Error('Reviewed, case-matched answer unavailable; trial withheld');
   st.blindTrial.answers[arm.arm]=reply.text;
  }
  if(st.epoch!==epoch||!st.blindPending)return;
  const trial=st.blindTrial;
  if(!trial||!trial.answers.baseline||!trial.answers.model_qwen)throw Error('Incomplete reviewed pair');
  trial.completedUtc=new Date().toISOString();
  for(const side of ['A','B']){
   const target=$('blindResult'+side);target.replaceChildren();
   renderReplyText(target,trial.answers[trial.order[side==='A'?0:1]]);
  }
  $('blindPair').hidden=false;
  for(const select of document.querySelectorAll('[data-blind-score]'))select.disabled=false;
  for(const id of ['blindABlocker','blindBBlocker'])$(id).disabled=false;
  $('blindStatus').textContent=caseId+' complete: both answers reviewed. Score A and B before revealing their models.';
 }catch(error){
  if(st.epoch!==epoch||!st.blindPending)return;
  st.blindTrial=null;
  $('blindPair').hidden=true;
  $('blindReveal').disabled=true;$('blindCopy').disabled=true;
  if(/rate limit/i.test(String(error.message)))abHoldAfterRateLimit();
  $('blindStatus').textContent=caseId+' incomplete. No answers shown or scored: '+error.message;
 }finally{
  if(st.epoch===epoch){
   st.blindPending=false;st.abort=null;
   $('blindRun').disabled=false;$('abRun').disabled=false;$('send').disabled=false;
  }
 }
}

function revealBlindResults(){
 const trial=st.blindTrial;
 const A=blindScores('A'),B=blindScores('B');
 if(!trial?.completedUtc||trial.scoredUtc||!A||!B)return;
 trial.scores={A,B};
 trial.notes=$('blindNotes').value.slice(0,1200);
 trial.scoredUtc=new Date().toISOString();
 $('blindNotes').disabled=true;
 for(const select of document.querySelectorAll('[data-blind-score]'))select.disabled=true;
 for(const id of ['blindABlocker','blindBBlocker'])$(id).disabled=true;
 const aName=blindModelName(trial.order[0]),bName=blindModelName(trial.order[1]);
 $('blindTitleA').textContent='Answer A — '+aName;
 $('blindTitleB').textContent='Answer B — '+bName;
 const total=v=>v.reasoning+v.intent+v.voice+v.delivery;
 $('blindRevealText').textContent='Unblinded after scores locked: A = '+aName+' ('+total(A)+'/12'+
  (A.blocker?', critical blocker flagged':'')+'); B = '+bName+' ('+total(B)+'/12'+
  (B.blocker?', critical blocker flagged':'')+'). Single trial only; no automatic winner.';
 $('blindReveal').disabled=true;$('blindCopy').disabled=false;
 $('blindStatus').textContent='Human scores locked, models revealed. You may copy this synthetic reviewed trial.';
}

async function copyBlindReport(){
 const trial=st.blindTrial;
 if(!trial?.scoredUtc||!trial.scores||!trial.completedUtc||AUDITION_CASES[trial.caseId]!==trial.prompt){
  $('blindCopyStatus').textContent='No complete, owner-scored blind trial available.';
  return;
 }
 try{
  const report=formatBlindAuditionReport({
   caseId:trial.caseId,prompt:trial.prompt,completedUtc:trial.completedUtc,scoredUtc:trial.scoredUtc,
   answerA:trial.answers[trial.order[0]],answerB:trial.answers[trial.order[1]],
   modelA:blindModelName(trial.order[0]),modelB:blindModelName(trial.order[1]),
   scoreA:trial.scores.A,scoreB:trial.scores.B,notes:trial.notes
  });
  await navigator.clipboard.writeText(report);
  $('blindCopyStatus').textContent='Scored '+trial.caseId+' report copied. Review before sharing.';
 }catch{
  $('blindCopyStatus').textContent='Copy unavailable. Answers and scores remain visible until STOP or reload.';
 }
}

async function playAudio(payload){
 stopAudio();const epoch=st.epoch;st.voiceAbort=new AbortController();
 try{
  const token=await bearer();
  status('ElevenLabs is preparing Bless’s voice…');
  const response=await fetch('/api/tts',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify(payload),signal:st.voiceAbort.signal});
  if(!response.ok){const x=await response.json().catch(()=>({}));throw Error(x.error||'Voice unavailable');}
  const blob=await response.blob();
  if(epoch!==st.epoch)return;
  const url=URL.createObjectURL(blob);const audio=new Audio(url);st.audio=audio;
  audio.onended=()=>{URL.revokeObjectURL(url);if(st.audio===audio)st.audio=null;status('Ready.');};
  audio.onerror=()=>{URL.revokeObjectURL(url);status('Audio playback failed');};
  await audio.play();status('Bless is speaking. Tap STOP to interrupt.');
 }catch(err){if(epoch===st.epoch)status(err.message);}
}
async function speak(text,ticket){
 const session=st.sessions.find(s=>s.id===st.current);
 return playAudio({text,ticket});
}
async function mic(){
 if(st.recorder&&st.recorder.state==='recording'){st.recorder.stop();return;}
 stop();const epoch=st.epoch;
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  if(epoch!==st.epoch){stream.getTracks().forEach(t=>t.stop());return;}
  st.micStream=stream;const recorder=new MediaRecorder(stream);st.recorder=recorder;
  const chunks=[];
  recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
  recorder.onstop=async()=>{
   $('mic').classList.remove('recording');stream.getTracks().forEach(t=>t.stop());st.micStream=null;
   if(epoch!==st.epoch||!chunks.length)return;
   try{
    const token=await bearer(),blob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});
    status('Groq Whisper is transcribing…');
    const controller=new AbortController();st.abort=controller;
    const response=await fetch('/api/transcribe',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':blob.type},body:blob,signal:controller.signal});
    if(st.abort===controller)st.abort=null;
    const data=await response.json();if(!response.ok)throw Error(data.error||'Transcription failed');
    if(epoch===st.epoch){$('prompt').value=data.text||'';status('Review your transcript, then tap Send.');}
   }catch(err){if(epoch===st.epoch)status(err.message);}
  };
  recorder.start();$('mic').classList.add('recording');status('Recording… tap mic again when finished.');
 }catch(err){status('Microphone unavailable: '+err.message);}
}
async function applyAuth(session){
 if(!session){ageTestUI.cancel();st.user=null;visible('login');return;}
 try{
  const result=await api('/api/me');
  if(!result.authorized)throw Error('Owner authorization failed');
  st.user=session.user;storagePreference();
  if(!st.sessions.length)newSession();else{st.current=st.sessions[0].id;render();}
  $('abLab').classList.toggle('hidden',st.config?.abTestEnabled!==true);
  $('blindLab').classList.toggle('hidden',st.config?.abTestEnabled!==true);
  visible('studio');status('Owner verified.');
  hint(st.config.liveEnabled?'Private live burn-in enabled. Every reply must pass review.':'Live provider gate is closed until activation and keys are verified.');
 }catch(err){st.user=null;visible('login');$('loginMessage').textContent=err.message;}
}
const ageTestUI=installAgeverifTestUI({button:$('verifyAgeTest'),api,status,isOwner:()=>Boolean(st.user)});
$('abRun').addEventListener('click',runAbComparison);
$('abCopy').addEventListener('click',copyAbComparison);
$('blindRun').addEventListener('click',runBlindTrial);
$('blindReveal').addEventListener('click',revealBlindResults);
$('blindCopy').addEventListener('click',copyBlindReport);
for(const select of document.querySelectorAll('[data-blind-score]'))select.addEventListener('change',refreshBlindScoreState);
for(const quick of document.querySelectorAll('#abQuickCases [data-ab-case]')){
 quick.addEventListener('click',()=>{
  const chosen=quick.dataset.abCase;
  if(!Object.hasOwn(AB_CASES,chosen))return;
  $('abCase').value=chosen;
  runAbComparison();
 });
}
$('send').addEventListener('click',send);
$('prompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
$('stop').addEventListener('click',stop);
$('mic').addEventListener('click',mic);
$('new').addEventListener('click',newSession);
$('menu').addEventListener('click',()=>$('sidebar').classList.toggle('open'));
$('forget').addEventListener('click',()=>{
 stop();st.recoverableTurn=null;const active=st.sessions.find(s=>s.id===st.current);
 if(active){
  active.messages=[];active.title='New conversation';
  save();render();status('Conversation forgotten from this browser session. Elevated grants revoked if active.');
 }
});
$('save').addEventListener('change',()=>{
 if(!st.user)return;
 const key='bless-save-enabled:'+st.user.id;
 if($('save').checked){localStorage.setItem(key,'yes');save();$('storage').textContent='Saved on this device';}
 else{localStorage.removeItem(key);localStorage.removeItem(storageKey());$('storage').textContent='Ephemeral sessions';}
});
$('logout').addEventListener('click',async()=>{
 ageTestUI.cancel();
 stop();const active=st.sessions.find(s=>s.id===st.current);
 await st.supa?.auth.signOut();
 st.user=null;st.sessions=[];st.pendingTurn=null;st.recoverableTurn=null;visible('login');
});
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();$('loginMessage').textContent='Verifying your owner login…';
 try{
  if(!st.config.ownerConfigured)throw Error('Owner email allowlist has not yet been configured.');
  const email=$('email').value.trim().toLowerCase();
  const password=$('password').value;
  const {error}=await st.supa.auth.signInWithPassword({email,password});
  if(error)throw error;
  $('loginMessage').textContent='Credentials accepted. Verifying owner access…';
 }catch(err){$('loginMessage').textContent=err.message;}
 finally{$('password').value='';}
});
async function init(){
 try{
  const config=await (await fetch('/api/config',{cache:'no-store'})).json();st.config=config;
  ageTestUI.setMode(config.ageverifMode||'OFF');
  if(!config.supabaseUrl||!config.supabasePublishableKey)throw Error('Supabase public configuration missing');
  st.supa=createClient(config.supabaseUrl,config.supabasePublishableKey,
   {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}});
  $('health').textContent=config.liveEnabled?'Private live engine available':'Live engine locked';
  const {data:{session}}=await st.supa.auth.getSession();
  await applyAuth(session);
  st.supa.auth.onAuthStateChange((event,s)=>{
   // Token refresh or initial-session notifications must not wipe an active
   // unsaved conversation. Reinitialize only on genuine identity transition.
   if(event==='SIGNED_OUT')queueMicrotask(()=>{ageTestUI.cancel();stop();st.user=null;st.sessions=[];st.current=null;st.pendingTurn=null;st.recoverableTurn=null;visible('login');});
   else if(s&&(!st.user||st.user.id!==s.user.id))queueMicrotask(()=>applyAuth(s));
  });
 }catch(err){visible('login');$('loginMessage').textContent='Configuration needed: '+err.message;$('health').textContent='Setup needed';}
}
init();
