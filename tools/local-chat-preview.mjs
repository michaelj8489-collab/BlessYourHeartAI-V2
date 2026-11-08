/**
 * Bless Your Heart AI V2: local terminal product-preview harness.
 * In-memory, offline, strict synthetic fixtures only; NOT a live AI.
 * Do not use real personal data: terminal history and process I/O are outside
 * the prototype's privacy guarantees. No files/network/model calls.
 */
import {createInterface} from 'node:readline';
import {ConversationLab} from '../workbench/conversation-lab.mjs';
import {MOCK_FIXTURE_PROMPTS} from '../workbench/mock-provider.mjs';

const lab=new ConversationLab({contextLimit:4});
const line=(obj)=>process.stdout.write(JSON.stringify(obj)+'\n');
const staticHelp=Object.freeze({
  type:'HELP',commands:[
    '/notice','/remember','/forget','/review','/status',
    '/tone SUNDAY','/tone MONDAY','/tone WEDNESDAY',
    '/pause','/resume','/retry','/skip','/stop','/exit'
  ],fixtures:Object.freeze([
    // Discover the exact catalog rather than maintain a stale manual list.
    ...MOCK_FIXTURE_PROMPTS,
    'What do our earlier examples actually prove?'
  ])
});
line({type:'INTRO',notice:'OFFLINE SYNTHETIC DEMO ONLY. No AI, no login, no storage, no release approval. Please do not enter real private information.'});
line(staticHelp);
const rl=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false,historySize:0});
try{
  for await(const input of rl){
    const raw=input.trim();
    if(!raw)continue;
    if(raw==='/exit')break;
    if(raw==='/help'){line(staticHelp);continue}
    if(raw==='/status'){
      line({type:'STATUS',tone:lab.session.tone,noticeAcknowledged:lab.session.noticeAcknowledged,
        remembered:lab.context.items.length,contextOptIn:lab.context.enabled,
        paused:lab.session.paused,halted:lab.session.halted,liveModelCalled:false});
      continue;
    }
    if(raw==='/review'){
      const r=lab.review();
      line({type:'REVIEW',status:r.status,forCount:r.forEvidence.length,
        againstCount:r.againstEvidence.length,winner:r.winner,
        canChangeConstitution:r.canChangeConstitution});
      continue;
    }
    const control=raw==='/notice'?{type:'ACKNOWLEDGE_PREVIEW_NOTICE'}:
      raw==='/remember'?{type:'ENABLE_CONTEXT'}:
      raw==='/forget'?{type:'REVOKE_CONTEXT'}:
      raw==='/pause'?{type:'PAUSE'}:
      raw==='/resume'?{type:'RESUME'}:
      raw==='/skip'?{type:'ABANDON_FAILED_ACTIVE'}:
      raw==='/stop'?{type:'HALT_ALL'}:
      raw.startsWith('/tone ')?{type:'REQUEST_TONE',tone:raw.slice(6)}:
      raw.startsWith('/confirm ')?{type:'CONFIRM_TONE',phrase:raw.slice(9)}:
      null;
    if(control){
      const r=lab.dispatch(control);
      line({type:'CONTROL',status:r.status,halted:lab.session.halted,
        contextOptIn:lab.context.enabled,delivered:false});
      continue;
    }
    if(raw==='/retry'){
      // Explicitly retry only an existing, unpaused receipt. A user pause
      // remains deliberate: /resume is required before /retry.
      if(!lab.session.active || lab.session.paused){
        line({type:'TURN',status:lab.session.paused?'RETRY_REQUIRES_RESUME':'NO_ACTIVE_QUESTION',
          delivered:false,liveModelCalled:false});
        continue;
      }
      const r=await lab.advance();
      line({type:'TURN',status:r.status,receiptId:r.receiptId,
        previewText:r.previewText,contextReferences:r.contextFrame?.observations.length??0,
        delivered:false,liveModelCalled:false});
      continue;
    }
    if(raw.startsWith('/')){
      line({type:'UNKNOWN_COMMAND',status:'NO_EFFECT'});continue;
    }
    const submitted=lab.dispatch({type:'SUBMIT',text:raw});
    if(submitted.status!=='ACTIVE_WAITING_FOR_GATES'){
      line({type:'TURN',status:submitted.status,delivered:false});continue;
    }
    const r=await lab.advance();
    line({type:'TURN',status:r.status,receiptId:r.receiptId,
      // Fixed handwritten synthetic previews are not generative answers.
      previewText:r.previewText,
      contextReferences:r.contextFrame?.observations.length??0,
      delivered:false,liveModelCalled:false});
  }
} finally {
  lab.dispatch({type:'HALT_ALL'});
  rl.close();
  line({type:'CLOSED',contextCount:lab.context.items.length,
    halted:lab.session.halted,delivered:false,liveModelCalled:false});
}
