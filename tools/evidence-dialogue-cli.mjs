/**
 * BlessYourHeartAI — developer-only interactive fictional conversation preview.
 * No model, network, private input, transcript storage, or runtime delivery.
 * Only exact commands and preauthored case/exhibit IDs are accepted.
 *
 * Run: npm run demo:evidence-dialogue
 * Try: /cases, /case SOLE_PREMISE, /add independent-test-record, /review
 */
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {EvidenceDialogueLab,listEvidenceDialogueCases}
  from '../workbench/evidence-dialogue-lab.mjs';

const COMMANDS=Object.freeze([
  '/cases','/case CASE_ID','/add EXHIBIT_ID','/remove EXHIBIT_ID',
  '/review','/tone SUNDAY|MONDAY|WEDNESDAY','/forget','/stop','/exit'
]);

/** No freeform chat inputs: this experience operates on fictional cards only. */
export function runEvidenceDialogueLine(lab,line,emit){
  if(!(lab instanceof EvidenceDialogueLab)||typeof line!=='string'||
     typeof emit!=='function')throw new TypeError('Invalid preview controller');
  const raw=line.trim();
  if(raw==='/cases'){
    emit('AVAILABLE FICTIONAL CASES');
    for(const item of listEvidenceDialogueCases()){
      emit('CASE '+item.id+': '+item.label);
      for(const e of item.exhibits)
        emit('  '+e.id+' ['+e.side+'] — '+e.label);
    }
    return false;
  }
  if(raw==='/help'){
    emit('COMMANDS: '+COMMANDS.join(' ; '));
    return false;
  }
  if(raw==='/exit'||raw==='/stop'){
    const result=lab.dispatch({type:'HALT_ALL'});
    emit('['+result.status+'] All in-memory fictional selections cleared.');
    return true;
  }
  let event;
  if(raw==='/review')event={type:'REVIEW'};
  else if(raw==='/forget')event={type:'FORGET'};
  else if(/^\/case [A-Z_]+$/.test(raw))
    event={type:'CHOOSE_CASE',caseId:raw.slice('/case '.length)};
  else if(/^\/add [a-z0-9-]+$/.test(raw))
    event={type:'ADD_EXHIBIT',exhibitId:raw.slice('/add '.length)};
  else if(/^\/remove [a-z0-9-]+$/.test(raw))
    event={type:'REMOVE_EXHIBIT',exhibitId:raw.slice('/remove '.length)};
  else if(/^\/tone [A-Z_]+$/.test(raw))
    event={type:'TONE',tone:raw.slice('/tone '.length)};
  else{
    emit('[NO_FREEFORM_INPUT] This offline lab accepts only fictional case-card commands; do not enter personal information.');
    return false;
  }
  const result=lab.dispatch(event);
  emit('['+result.status+']'+
    (result.adjudication?' '+result.adjudication:'')+
    (result.positionChanged?' — PREVIOUS POSITION REVISED':''));
  if(result.previewText)emit('BlessYourHeartAI [fictional developer preview only]:\n'+result.previewText);
  return false;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const lab=new EvidenceDialogueLab();
  const emit=text=>process.stdout.write(text+'\n');
  emit('BlessYourHeartAI — OFFLINE FICTIONAL PRODUCT LAB. NO MODEL. NO REAL USER DATA. NO DELIVERY.');
  emit('Choose /cases to inspect synthetic scenarios; /help for commands.');
  const rl=createInterface({input:process.stdin,crlfDelay:Infinity,
    terminal:false,historySize:0});
  let stopped=false;
  rl.on('line',line=>{
    if(stopped)return;
    if(runEvidenceDialogueLine(lab,line,emit)){
      stopped=true;rl.close();
    }
  });
  rl.on('close',()=>{
    if(!stopped)lab.dispatch({type:'HALT_ALL'});
    emit('[CLOSED] All ephemeral fictional case selections discarded.');
  });
  process.on('SIGINT',()=>{if(!stopped){stopped=true;lab.dispatch({type:'HALT_ALL'});rl.close();}});
}
