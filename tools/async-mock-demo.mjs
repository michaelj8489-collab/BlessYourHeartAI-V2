import {AsyncMockWorkbench} from '../workbench/async-mock-host.mjs';
import {generateMockCompletion} from '../workbench/mock-provider.mjs';

let resolveLater;
const pausePort={generate:()=>new Promise(resolve=>{resolveLater=resolve})};
const host=new AsyncMockWorkbench({port:pausePort});
host.dispatch({type:'ACKNOWLEDGE_PREVIEW_NOTICE'});
host.dispatch({type:'SUBMIT',text:'Hi, Bless.'});
const pending=host.advance();
host.dispatch({type:'HALT_ALL'});
resolveLater(generateMockCompletion({receiptId:1,prompt:'Hi, Bless.'}));
const stale=await pending;
const resumed=await host.advance();
if(stale.status!=='STALE_REPLY_DISCARDED'||resumed.status!=='HALTED_NO_RESTART'||
   stale.delivered||stale.liveModelCalled)
  throw new Error('Stale offline response escaped shutdown');
process.stdout.write(JSON.stringify({
  kind:'ASYNC_CANCELLATION_MOCK',
  staleStatus:stale.status,
  finalStatus:resumed.status,
  liveModelCalled:false,delivered:false,halted:host.session.halted
},null,2)+'\n');
