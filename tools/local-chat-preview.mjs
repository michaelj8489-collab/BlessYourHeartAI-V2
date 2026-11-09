/**
 * BlessYourHeartAI: interruptible, offline synthetic terminal workbench.
 * This non-runtime diagnostic surface has no model/network/output-delivery path.
 * No personal data: terminal history and process I/O are not private storage.
 */
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {ConversationLab} from '../workbench/conversation-lab.mjs';
import {MOCK_FIXTURE_PROMPTS} from '../workbench/mock-provider.mjs';

const staticHelp=Object.freeze({
  type:'HELP',commands:[
    '/notice','/remember','/forget','/review','/status',
    '/tone SUNDAY','/tone MONDAY','/tone WEDNESDAY',
    '/pause','/resume','/retry','/skip','/stop','/exit'
  ],fixtures:Object.freeze([
    ...MOCK_FIXTURE_PROMPTS,
    'What do our earlier examples actually prove?'
  ])
});
const interruptCommand=raw=>
  ['/stop','/exit','/pause','/forget'].includes(raw)||raw.startsWith('/tone ');

/**
 * Non-blocking line controller. All events are in-memory synthetic fixtures.
 * Urgent commands can overtake a delayed provider, but stale completion never
 * prints diagnostic previewText after pause/tone/revoke/halt/exit invalidation.
 * Ordinary inputs remain FIFO and are processed only after active completion.
 */
export function createTerminalPreview({lab=new ConversationLab({contextLimit:4}),emit}={}){
  if(typeof emit!=='function')throw new TypeError('An output sink is required');
  let queue=[];
  let inflight=null;
  let scheduled=false;
  let ended=false;
  let closed=false;
  const out=value=>emit(Object.freeze(value));
  out({type:'INTRO',notice:'OFFLINE SYNTHETIC DEMO ONLY. No AI, no login, no storage, no release approval. Please do not enter real private information.'});
  out(staticHelp);

  function close(){
    if(closed)return;
    closed=true;
    queue=[];
    inflight=null;
    lab.dispatch({type:'HALT_ALL'});
    out({type:'CLOSED',contextCount:lab.context.items.length,
      halted:lab.session.halted,delivered:false,liveModelCalled:false});
  }
  function printTurn(r){
    out({type:'TURN',status:r.status,receiptId:r.receiptId,
      previewText:r.previewText,contextReferences:r.contextFrame?.observations.length??0,
      delivered:false,liveModelCalled:false});
  }
  function schedule(){
    if(closed||scheduled)return;
    scheduled=true;
    // Schedule after immediate fixture promise microtasks. This preserves
    // command order for piped tests while still serving truly delayed calls.
    setImmediate(()=>{scheduled=false;pump();});
  }
  function startAdvance(){
    if(inflight||closed)return;
    const active=lab.session.active;
    const token={receiptId:active?.id??null};
    inflight=token;
    let task;
    try { task=lab.advance(); } catch {
      inflight=null;
      lab.dispatch({type:'HALT_ALL'});
      out({type:'TURN',status:'UNEXPECTED_CLI_FAILURE_HALTED',
        delivered:false,liveModelCalled:false});
      schedule();
      return;
    }
    Promise.resolve(task).then(r=>{
      if(inflight!==token||closed)return;
      inflight=null;
      printTurn(r);
      schedule();
    },()=>{
      if(inflight!==token||closed)return;
      inflight=null;
      lab.dispatch({type:'HALT_ALL'});
      out({type:'TURN',status:'UNEXPECTED_CLI_FAILURE_HALTED',
        delivered:false,liveModelCalled:false});
      schedule();
    });
  }
  function control(raw){
    const oldTone=lab.session.tone;
    const c=raw==='/notice'?{type:'ACKNOWLEDGE_PREVIEW_NOTICE'}:
      raw==='/remember'?{type:'ENABLE_CONTEXT'}:
      raw==='/forget'?{type:'REVOKE_CONTEXT'}:
      raw==='/pause'?{type:'PAUSE'}:
      raw==='/resume'?{type:'RESUME'}:
      raw==='/skip'?{type:'ABANDON_FAILED_ACTIVE'}:
      raw==='/stop'?{type:'HALT_ALL'}:
      raw.startsWith('/tone ')?{type:'REQUEST_TONE',tone:raw.slice(6)}:
      raw.startsWith('/confirm ')?{type:'CONFIRM_TONE',phrase:raw.slice(9)}:
      null;
    if(!c)return false;
    const r=lab.dispatch(c);
    const changed=lab.session.tone!==oldTone;
    const revokedInFlight=raw==='/forget'&&r.receiptId!==null;
    const interrupted=inflight && (lab.session.halted || lab.session.paused || changed || revokedInFlight);
    const receiptId=inflight?.receiptId??null;
    if(interrupted)inflight=null;
    out({type:'CONTROL',status:r.status,halted:lab.session.halted,
      contextOptIn:lab.context.enabled,delivered:false});
    if(interrupted){
      out({type:'INTERRUPTION',status:lab.session.halted?'HALTED_NO_RESTART':
        lab.session.paused?'RESUME_THEN_RETRY':'RETRY_AVAILABLE',receiptId,
        previewText:null,delivered:false,liveModelCalled:false});
    }
    return true;
  }
  function process(raw){
    if(raw==='/exit'){close();return;}
    if(raw==='/help'){out(staticHelp);return;}
    if(raw==='/status'){
      out({type:'STATUS',tone:lab.session.tone,noticeAcknowledged:lab.session.noticeAcknowledged,
        remembered:lab.context.items.length,contextOptIn:lab.context.enabled,
        paused:lab.session.paused,halted:lab.session.halted,liveModelCalled:false});
      return;
    }
    if(raw==='/review'){
      const r=lab.review();
      out({type:'REVIEW',status:r.status,forCount:r.forEvidence.length,
        againstCount:r.againstEvidence.length,winner:r.winner,
        canChangeConstitution:r.canChangeConstitution});
      return;
    }
    if(control(raw))return;
    if(raw==='/retry'){
      if(!lab.session.active||lab.session.paused){
        out({type:'TURN',status:lab.session.paused?'RETRY_REQUIRES_RESUME':'NO_ACTIVE_QUESTION',
          delivered:false,liveModelCalled:false});
        return;
      }
      startAdvance();
      return;
    }
    if(raw.startsWith('/')){
      out({type:'UNKNOWN_COMMAND',status:'NO_EFFECT'});return;
    }
    const submitted=lab.dispatch({type:'SUBMIT',text:raw});
    if(submitted.status!=='ACTIVE_WAITING_FOR_GATES'){
      out({type:'TURN',status:submitted.status,delivered:false});return;
    }
    startAdvance();
  }
  function pump(){
    if(closed)return;
    while(queue.length&&!closed){
      if(inflight){
        const index=queue.findIndex(interruptCommand);
        if(index<0)break;
        const urgent=queue.splice(index,1)[0];
        process(urgent);
        continue;
      }
      process(queue.shift());
      if(inflight){
        // Let a fast canned generation settle in microtasks before a later
        // piped command is considered an interruption; delayed calls yield.
        schedule();
        break;
      }
    }
    if(ended&&!queue.length&&!inflight)close();
  }
  return Object.freeze({
    submit(input){
      if(closed)return;
      if(typeof input!=='string')throw new TypeError('CLI line must be text');
      const raw=input.trim();
      if(!raw)return;
      queue.push(raw);
      schedule();
    },
    end(){ended=true;schedule();},
    get state(){return Object.freeze({closed,active:inflight!==null,
      halted:lab.session.halted,queued:queue.length});}
  });
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const cli=createTerminalPreview({emit:obj=>process.stdout.write(JSON.stringify(obj)+'\n')});
  const rl=createInterface({input:process.stdin,crlfDelay:Infinity,
    terminal:false,historySize:0});
  rl.on('line',s=>cli.submit(s));
  rl.on('close',()=>cli.end());
  process.on('SIGINT',()=>{cli.submit('/stop');cli.submit('/exit');});
}
