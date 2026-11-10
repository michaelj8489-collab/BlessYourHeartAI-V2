import {createClient} from '@supabase/supabase-js';
import './style.css';
const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID();
const st={config:null,supa:null,user:null,sessions:[],current:null,epoch:0,abort:null,voiceAbort:null,audio:null,recorder:null,micStream:null};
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
 if(st.abort){st.abort.abort();st.abort=null;}
 stopAudio();
 if(st.recorder&&st.recorder.state!=='inactive'){try{st.recorder.stop();}catch{}}
 if(st.micStream){st.micStream.getTracks().forEach(x=>x.stop());st.micStream=null;}
 $('mic').classList.remove('recording');
 $('send').disabled=false;
 status('Stopped. Stale replies and playback discarded.');
}
function visible(view){$('login').classList.toggle('hidden',view!=='login');$('studio').classList.toggle('hidden',view!=='studio');}
function storageKey(){return 'bless-private-sessions:'+(st.user?.id||'none');}
function save(){
 if(!st.user||!$('save').checked)return;
 try{localStorage.setItem(storageKey(),JSON.stringify(st.sessions.slice(0,20)));}catch{}
}
function storagePreference(){
 if(!st.user)return;
 $('save').checked=localStorage.getItem('bless-save-enabled:'+st.user.id)==='yes';
 st.sessions=[];
 if($('save').checked){try{const data=JSON.parse(localStorage.getItem(storageKey())||'[]');if(Array.isArray(data))st.sessions=data.slice(0,20);}catch{}}
 $('storage').textContent=$('save').checked?'Saved on this device':'Ephemeral sessions';
}
function newSession(){
 stop();
 st.sessions.unshift({id:uid(),title:'New conversation',mode:$('tone').value,messages:[]});
 st.sessions=st.sessions.slice(0,20);
 st.current=st.sessions[0].id;save();render();
}
function selectSession(id){stop();st.current=id;render();}
function appendBubble(container,message){
 const bubble=document.createElement('article');bubble.className='bubble '+message.role;
 const head=document.createElement('div');head.className='bubble-head';
 head.textContent=message.role==='user'?'YOUR ARGUMENT':'BLESS · '+(message.mode||'SUNDAY');
 const content=document.createElement('div');content.textContent=message.content;bubble.append(head,content);
 if(message.role==='assistant'&&message.ticket){
  const play=document.createElement('button');play.className='bubble-action';play.textContent='▶ Hear Bless';
  play.onclick=()=>speak(message.content,message.ticket);bubble.append(play);
 }
 container.appendChild(bubble);
}
function render(){
 const side=$('sessions');side.replaceChildren();
 for(const session of st.sessions){
  const button=document.createElement('button');button.className='session'+(session.id===st.current?' active':'');
  button.textContent=session.title;button.onclick=()=>selectSession(session.id);side.appendChild(button);
 }
 const current=st.sessions.find(s=>s.id===st.current);
 const panel=$('messages');panel.replaceChildren();
 if(!current)return;
 $('tone').value=current.mode||'SUNDAY';
 for(const message of current.messages)appendBubble(panel,message);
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
 stop();const epoch=st.epoch;
 const history=session.messages.map(m=>({role:m.role,content:m.content})).slice(-16);
 session.messages.push({role:'user',content:text});
 if(session.messages.length===1)session.title=text.slice(0,48);
 $('prompt').value='';save();render();$('send').disabled=true;
 st.abort=new AbortController();status('Bless is examining the evidence…');
 try{
  const answer=await api('/api/chat',{text,mode:$('tone').value,history},st.abort.signal);
  if(st.epoch!==epoch)return;
  session.messages.push({role:'assistant',content:answer.text,mode:answer.mode,ticket:answer.speechTicket||null});
  save();render();status('Reply independently screened before display.');
  if($('speak').checked&&answer.speechTicket)await speak(answer.text,answer.speechTicket);
 }catch(err){if(st.epoch===epoch){status(err.message);hint('No unchecked reply was shown or spoken.');}}
 finally{if(st.epoch===epoch){st.abort=null;$('send').disabled=false;}}
}
async function speak(text,ticket){
 stopAudio();const epoch=st.epoch;st.voiceAbort=new AbortController();
 try{
  const token=await bearer();
  status('ElevenLabs is preparing Bless’s voice…');
  const response=await fetch('/api/tts',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({text,ticket}),signal:st.voiceAbort.signal});
  if(!response.ok){const x=await response.json().catch(()=>({}));throw Error(x.error||'Voice unavailable');}
  const blob=await response.blob();
  if(epoch!==st.epoch)return;
  const url=URL.createObjectURL(blob);const audio=new Audio(url);st.audio=audio;
  audio.onended=()=>{URL.revokeObjectURL(url);if(st.audio===audio)st.audio=null;status('Ready.');};
  audio.onerror=()=>{URL.revokeObjectURL(url);status('Audio playback failed');};
  await audio.play();status('Bless is speaking. Tap STOP to interrupt.');
 }catch(err){if(epoch===st.epoch)status(err.message);}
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
 if(!session){st.user=null;visible('login');return;}
 try{
  const result=await api('/api/me');
  if(!result.authorized)throw Error('Owner authorization failed');
  st.user=session.user;storagePreference();
  if(!st.sessions.length)newSession();else{st.current=st.sessions[0].id;render();}
  visible('studio');status('Owner verified.');
  hint(st.config.liveEnabled?'Private live burn-in enabled. Every reply must pass review.':'Live provider gate is closed until activation and keys are verified.');
 }catch(err){st.user=null;visible('login');$('loginMessage').textContent=err.message;}
}
$('send').addEventListener('click',send);
$('prompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
$('stop').addEventListener('click',stop);
$('mic').addEventListener('click',mic);
$('new').addEventListener('click',newSession);
$('menu').addEventListener('click',()=>$('sidebar').classList.toggle('open'));
$('forget').addEventListener('click',()=>{
 stop();const active=st.sessions.find(s=>s.id===st.current);
 if(active){active.messages=[];active.title='New conversation';save();render();status('Conversation forgotten from this browser session.');}
});
$('save').addEventListener('change',()=>{
 if(!st.user)return;
 const key='bless-save-enabled:'+st.user.id;
 if($('save').checked){localStorage.setItem(key,'yes');save();$('storage').textContent='Saved on this device';}
 else{localStorage.removeItem(key);localStorage.removeItem(storageKey());$('storage').textContent='Ephemeral sessions';}
});
$('tone').addEventListener('change',()=>{
 const value=$('tone').value;
 if(!st.config.highTonesEnabled&&(value==='FRIDAY'||value==='SATURDAY_NIGHT')){
  $('tone').value='SUNDAY';status('High-tone consent and safety gates are not yet authorized.');return;
 }
 stop();const active=st.sessions.find(s=>s.id===st.current);if(active)active.mode=value;save();
});
$('logout').addEventListener('click',async()=>{
 stop();await st.supa?.auth.signOut();st.user=null;st.sessions=[];visible('login');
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
   if(event==='SIGNED_OUT')queueMicrotask(()=>{stop();st.user=null;st.sessions=[];st.current=null;visible('login');});
   else if(s&&(!st.user||st.user.id!==s.user.id))queueMicrotask(()=>applyAuth(s));
  });
 }catch(err){visible('login');$('loginMessage').textContent='Configuration needed: '+err.message;$('health').textContent='Setup needed';}
}
init();
