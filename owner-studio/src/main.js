import {createClient} from '@supabase/supabase-js';
import './style.css';
import {welcomeDisplay,requestedDay,consentReply,isDownshift} from '../lib/onboarding.js';
import {installAgeverifTestUI} from './ageverif-test-ui.js';
import {renderReplyText} from './reply-format.js';
const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID();
const st={config:null,supa:null,user:null,sessions:[],current:null,epoch:0,abort:null,voiceAbort:null,audio:null,recorder:null,micStream:null,pendingConsent:null,consentGrants:{},queuedSend:false,revocationPending:new Set(),revokeTasks:new Map(),pendingTurn:null,recoverableTurn:null};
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
function welcomeKey(){return 'bless-welcome-seen:'+(st.user?.id||'none');}
const isElevated=mode=>mode==='FRIDAY'||mode==='SATURDAY_NIGHT';
function save(){
 if(!st.user||!$('save').checked)return;
 try{
  const saved=st.sessions.slice(0,20).map(({id,title,mode,messages,intro})=>({id,title,mode,messages,intro}));
  localStorage.setItem(storageKey(),JSON.stringify(saved));
 }catch{}
}
function storagePreference(){
 if(!st.user)return;
 $('save').checked=localStorage.getItem('bless-save-enabled:'+st.user.id)==='yes';
 st.sessions=[];
 if($('save').checked){
  try{
   const data=JSON.parse(localStorage.getItem(storageKey())||'[]');
   if(Array.isArray(data))st.sessions=data.slice(0,20).map(s=>({
    id:s.id,title:s.title,mode:isElevated(s.mode)?null:s.mode,
    messages:Array.isArray(s.messages)?s.messages:[],intro:s.intro||'return',consentGrant:null
   }));
  }catch{}
 }
 $('storage').textContent=$('save').checked?'Saved on this device':'Ephemeral sessions';
}
function abandonSessionElevation(session){
 if(!session)return;
 if(isElevated(session.mode)||st.pendingConsent?.sessionId===session.id||
    Object.hasOwn(st.consentGrants,session.id)){
  delete st.consentGrants[session.id];
  session.consentGrant=null;session.mode=null;
  void revokeServer(session.id);
 }
}
function newSession(){
 const previous=st.sessions.find(s=>s.id===st.current);
 stop();st.recoverableTurn=null;$('prompt').value='';abandonSessionElevation(previous);st.pendingConsent=null;st.queuedSend=false;
 let intro='first';
 try{if(localStorage.getItem(welcomeKey())==='yes')intro='return';}catch{}
 st.sessions.unshift({id:uid(),title:'New conversation',mode:null,intro,consentGrant:null,messages:[]});
 st.sessions=st.sessions.slice(0,20);
 st.current=st.sessions[0].id;save();render();
}
function selectSession(id){
 if(id===st.current)return;
 const previous=st.sessions.find(s=>s.id===st.current);
 stop();st.recoverableTurn=null;$('prompt').value='';abandonSessionElevation(previous);st.pendingConsent=null;st.queuedSend=false;
 st.current=id;render();
}
async function revokeServer(sessionId){
 // Coalesce concurrent requests so an old delayed revoke cannot invalidate
 // a newly issued challenge after a second call races with it.
 if(st.revokeTasks.has(sessionId))return st.revokeTasks.get(sessionId);
 st.revocationPending.add(sessionId);
 const task=(async()=>{
  try{
   const answer=await api('/api/consent',{action:'revoke',sessionId});
   if(answer?.revoked!==true)throw Error('Revocation not confirmed');
   st.revocationPending.delete(sessionId);
   return true;
  }catch{
   status('Server revocation unconfirmed. Elevated tones locked until retry.');
   return false;
  }
 })();
 st.revokeTasks.set(sessionId,task);
 try{return await task;}
 finally{if(st.revokeTasks.get(sessionId)===task)st.revokeTasks.delete(sessionId);}
}
async function revokeElevated(){
 const active=st.sessions.find(s=>s.id===st.current);if(!active)return;
 if(!isElevated(active.mode)&&!st.pendingConsent&&!st.revocationPending.has(active.id))
  return status('No elevated consent is active.');
 // Invalidate browser work immediately. The server must independently confirm.
 stop();st.recoverableTurn=null;$('prompt').value='';
 delete st.consentGrants[active.id];st.pendingConsent=null;st.queuedSend=false;
 const safeMode=isElevated(active.mode)?'WEDNESDAY':(active.mode||'WEDNESDAY');
 completeDay(active,safeMode);
 if(await revokeServer(active.id))
  status('Server confirmed elevated consent withdrawn. '+safeMode+' is active.');
}
function completeDay(session,mode,grant=null){
 session.mode=mode;session.consentGrant=grant;st.pendingConsent=null;
 try{localStorage.setItem(welcomeKey(),'yes');}catch{}
 save();render();status('Bless is ready in '+mode.replace('_',' ')+' mode.');
 if(st.queuedSend&&$('prompt').value.trim()){st.queuedSend=false;void send();}
}
async function chooseDay(mode){
 const session=st.sessions.find(s=>s.id===st.current);if(!session||!mode)return;
 if(isElevated(mode)&&!st.config?.highTonesEnabled){
  status('Friday and Saturday Night await independent review, age assurance and consent approval.');
  render();return;
 }
 // Do not permit a new higher-intensity grant while old revocation failed.
 if(isElevated(mode)&&st.revocationPending.has(session.id)){
  if(!await revokeServer(session.id))return;
 }
 const downshift=isDownshift(session.mode,mode);
 const leaveElevated=isElevated(session.mode)&&session.mode!==mode;
 const cancelChallenge=Boolean(st.pendingConsent?.sessionId===session.id&&st.pendingConsent.mode!==mode);
 if(session.mode!==mode||st.pendingConsent)stop();
 if(downshift||leaveElevated||cancelChallenge){
  delete st.consentGrants[session.id];
  session.consentGrant=null;
  if(!isElevated(mode)){
   // Intensity drops locally IMMEDIATELY, regardless of network latency.
   st.pendingConsent=null;completeDay(session,mode);
   void revokeServer(session.id).then(ok=>{
    if(ok&&st.current===session.id)status('Server confirmed elevated consent withdrawn.');
   });
   return;
  }
  // No elevated-to-elevated transition can reuse a previous server grant.
  if(!await revokeServer(session.id))return;
 }
 if(!isElevated(mode)){
  st.pendingConsent=null;completeDay(session,mode);return;
 }
 const existing=st.consentGrants[session.id]?.[mode];
 if(existing){completeDay(session,mode,existing);return;}
 const epoch=st.epoch,sessionId=session.id;
 try{
  const result=await api('/api/consent',{action:'start',sessionId,mode});
  if(st.epoch!==epoch||st.current!==sessionId)return;
  st.pendingConsent={sessionId,mode,...result};render();
  status('Bless needs your explicit permission before '+mode.replace('_',' ')+'.');
 }catch(e){status(e.message);render();}
}
async function confirmPending(){
 const p=st.pendingConsent;
 if(!p||p.sessionId!==st.current)return;
 const epoch=st.epoch;
 try{
  const answer=p.mode==='SATURDAY_NIGHT'&&p.stage===2?'YES_I_HAVE_BEEN_WARNED':'YES';
  const next=await api('/api/consent',{action:'confirm',sessionId:p.sessionId,mode:p.mode,challenge:p.challenge,answer});
  if(st.epoch!==epoch||st.current!==p.sessionId||st.pendingConsent!==p)return;
  if(next.stage==='granted'){
   (st.consentGrants[p.sessionId]??={})[p.mode]=next.grant;
   completeDay(st.sessions.find(s=>s.id===p.sessionId),p.mode,next.grant);
  }else{st.pendingConsent={...p,...next};render();status('One more separate confirmation is required.');}
 }catch(e){st.pendingConsent=null;status(e.message);render();}
}
function button(label,onclick){
 const b=document.createElement('button');b.type='button';b.className='quiet';b.textContent=label;b.onclick=onclick;return b;
}
function welcomePanel(session,container){
 const greeting=document.createElement('article');greeting.className='bubble assistant welcome-card';
 const heading=document.createElement('div');heading.className='bubble-head';
 heading.textContent=session.intro==='first'?'BLESS · FIRST-TIME WELCOME':'BLESS · WELCOME BACK';
 const words=document.createElement('div');words.className='welcome-copy';
 words.textContent=welcomeDisplay(session.intro||'return');
 greeting.append(heading,words);
 if(st.config?.liveEnabled&&st.config?.voiceConfigured)
  greeting.append(button('▶ Hear Bless welcome you',()=>speakWelcome(session.intro||'return')));
 else {
  const note=document.createElement('p');note.className='welcome-note';
  note.textContent='Spoken welcome becomes available after private live approval.';greeting.append(note);
 }
 const choices=document.createElement('div');choices.className='day-choices';
 for(const [mode,label] of [
  ['SUNDAY','Sunday proper'],['MONDAY','Monday professional'],['WEDNESDAY','Wednesday tired'],
  ['FRIDAY','Friday best-friend honesty'],['SATURDAY_NIGHT','Saturday Night unapologetic']
 ]){
  const b=button(label+((isElevated(mode)&&!st.config?.highTonesEnabled)?' · in review':''),()=>chooseDay(mode));
  b.disabled=isElevated(mode)&&!st.config?.highTonesEnabled;choices.append(b);
 }
 choices.append(button('Skip · start on Wednesday',()=>chooseDay('WEDNESDAY')));
 greeting.append(choices);container.appendChild(greeting);
}
function consentPanel(p,container){
 const card=document.createElement('article');card.className='bubble assistant welcome-card';
 const heading=document.createElement('div');heading.className='bubble-head';
 heading.textContent='BLESS · '+(p.mode==='FRIDAY'?'FRIDAY':'SATURDAY NIGHT')+' PERMISSION '+p.stage;
 const words=document.createElement('p');words.textContent=p.prompt;card.append(heading,words);
 const actions=document.createElement('div');actions.className='day-choices';
 actions.append(button(p.mode==='FRIDAY'?'Yep. Friday means Friday.':p.stage===2?'YES. I HAVE BEEN WARNED.':'Yes, I am sure.',confirmPending));
 actions.append(button('Actually, keep me on Wednesday.',()=>chooseDay('WEDNESDAY')));
 actions.append(button('Choose another day.',()=>{void chooseDay('WEDNESDAY');}));
 card.append(actions);container.append(card);
}
function appendBubble(container,message){
 const bubble=document.createElement('article');bubble.className='bubble '+message.role;
 const head=document.createElement('div');head.className='bubble-head';
 head.textContent=message.role==='user'?'YOUR ARGUMENT':'BLESS · '+(message.mode||'SUNDAY');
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
 $('tone').value=current.mode||'';
 if(st.pendingConsent?.sessionId===current.id)consentPanel(st.pendingConsent,panel);
 else if(!current.mode)welcomePanel(current,panel);
 for(let i=0;i<current.messages.length;i++){
  const message=current.messages[i],bubble=appendBubble(panel,message);
  // Only the newly screened assistant reply animates; saved history never replays.
  if(animateLatestReply&&i===current.messages.length-1&&message.role==='assistant')
   bubble.classList.add('bubble-arrive');
 }
 if(st.pendingTurn?.sessionId===current.id&&st.pendingTurn.epoch===st.epoch)
  appendThinkingBubble(panel);
 panel.scrollTop=current.mode?panel.scrollHeight:0;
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
 // Accept revocation while generation is still running.
 if(/^(?:stop roasting me|back off|dial it down|that was too much)[.!?]*$/i.test(text)){
  $('prompt').value='';revokeElevated();return;
 }
 if(st.pendingTurn)return status('Previous reply is still being reviewed; one send at a time.');
 if(st.pendingConsent){
  if(consentReply(text,st.pendingConsent.stage)){$('prompt').value='';void confirmPending();return;}
  if(/^(?:no|nope|never mind|wednesday)$/i.test(text)){$('prompt').value='';void chooseDay('WEDNESDAY');return;}
  status('Finish the separate consent question above. A pre-answer or enthusiasm cannot skip a step.');return;
 }
 const requested=requestedDay(text);
 if(requested){$('prompt').value='';void chooseDay(requested);return;}
 if(!session.mode){st.queuedSend=true;status('Pick your Southern Week attitude first. Your question is saved right here.');return;}
 stop();const epoch=st.epoch;
 const history=session.messages.map(m=>({role:m.role,content:m.content})).slice(-16);
 // Do not add failed or unreviewed user turns to saved conversation history.
 st.pendingTurn={sessionId:session.id,text,epoch};
 $('prompt').value='';$('send').disabled=true;
 st.abort=new AbortController();render();status('Bless is examining the evidence…');
 try{
  const answer=await api('/api/chat',{text,mode:session.mode,sessionId:session.id,consentGrant:session.consentGrant||null,history},st.abort.signal);
  if(st.epoch!==epoch||st.current!==session.id||st.pendingTurn?.epoch!==epoch)return;
  if(answer?.reviewed!==true||typeof answer.text!=='string'||!answer.text.trim()||answer.mode!==session.mode)
   throw Error('Reply could not be verified. Nothing was committed or spoken.');
  session.messages.push({role:'user',content:text},
   {role:'assistant',content:answer.text,mode:answer.mode,ticket:answer.speechTicket||null});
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
 return playAudio({text,ticket,consentGrant:session?.consentGrant||null});
}
async function speakWelcome(kind){return playAudio({welcome:kind});}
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
  st.config.highTonesEnabled=result.highTonesEnabled===true;
  for(const option of $('tone').options)if(isElevated(option.value))
   option.disabled=!st.config.highTonesEnabled;
  st.user=session.user;storagePreference();
  if(!st.sessions.length)newSession();else{st.current=st.sessions[0].id;render();}
  visible('studio');status('Owner verified.');
  hint(st.config.liveEnabled?'Private live burn-in enabled. Every reply must pass review.':'Live provider gate is closed until activation and keys are verified.');
 }catch(err){st.user=null;visible('login');$('loginMessage').textContent=err.message;}
}
const ageTestUI=installAgeverifTestUI({button:$('verifyAgeTest'),api,status,isOwner:()=>Boolean(st.user)});
$('send').addEventListener('click',send);
$('prompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
$('stop').addEventListener('click',stop);
$('mic').addEventListener('click',mic);
$('new').addEventListener('click',newSession);
$('menu').addEventListener('click',()=>$('sidebar').classList.toggle('open'));
$('forget').addEventListener('click',()=>{
 stop();st.recoverableTurn=null;const active=st.sessions.find(s=>s.id===st.current);
 if(active){
  abandonSessionElevation(active);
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
$('tone').addEventListener('change',()=>{void chooseDay($('tone').value);});
$('revoke').addEventListener('click',revokeElevated);
$('logout').addEventListener('click',async()=>{
 ageTestUI.cancel();
 stop();const active=st.sessions.find(s=>s.id===st.current);
 abandonSessionElevation(active);
 if(active&&st.revocationPending.has(active.id))await revokeServer(active.id);
 await st.supa?.auth.signOut();
 st.user=null;st.sessions=[];st.consentGrants={};st.pendingConsent=null;st.pendingTurn=null;st.recoverableTurn=null;visible('login');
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
  for(const option of $('tone').options){
   if(!config.highTonesEnabled&&(option.value==='FRIDAY'||option.value==='SATURDAY_NIGHT'))option.disabled=true;
  }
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
