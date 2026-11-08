/**
 * Provider-neutral, OFFLINE ASYNC WORKBENCH. NOT packaged or approved for users.
 * Default model port is a hand-authored in-memory fixture; test-only port
 * injection allows deterministic race/abort tests (never a live API here).
 * This host can expose diagnostic preview text to the test harness only.
 * It never sends output through the V2 runtime's permanent HALT_ALL gate.
 */
import {createConversation,stepConversation} from './conversation.mjs';
import {generateMockCompletion} from './mock-provider.mjs';
import {screenMockInput,screenMockOutput} from './mock-safety.mjs';

const defaultPort=Object.freeze({
  async generate({receiptId,text,contextFrame,tone}){
    return generateMockCompletion({receiptId,prompt:text,contextFrame,tone});
  }
});
const report=(session,status,extras={})=>Object.freeze({
  session,status,receiptId:extras.receiptId??null,
  previewText:extras.previewText??null,
  safetyReason:extras.safetyReason??null,
  mockCalled:extras.mockCalled===true,
  liveModelCalled:false,
  delivered:false
});

export class AsyncMockWorkbench {
  #session;
  #port;
  #generation=0;
  #inflight=null;

  constructor({port=defaultPort,queueLimit=4}={}) {
    if(!port || typeof port.generate!=='function')
      throw new TypeError('Test port must implement generate');
    this.#port=port;
    this.#session=createConversation({queueLimit});
  }
  get session(){return this.#session;}

  #cancelInflight(){
    if(!this.#inflight) return;
    this.#generation++;
    const old=this.#inflight;
    this.#inflight=null;
    old.controller.abort();
  }
  dispatch(event){
    // Never let a UI caller forge the controller's receipt completion.
    if(event?.type==='COMPLETE_ACTIVE'||event?.type==='CANCEL_ACTIVE') return report(this.#session,'DIRECT_COMPLETION_DENIED');
    const next=stepConversation(this.#session,event);
    this.#session=next.session;
    if(event.type==='PAUSE'||event.type==='HALT_ALL') this.#cancelInflight();
    return report(this.#session,next.code);
  }
  cancelActiveForContextRevocation(){
    // Unlike PAUSE, revocation abandons the active in-flight receipt and
    // promotes the next queued receipt. No hidden retry behind the queue.
    if(!this.#inflight || !this.#session.active)
      return report(this.#session,'NO_INFLIGHT_CONTEXT_GENERATION');
    const receiptId=this.#session.active.id;
    this.#cancelInflight();
    const next=stepConversation(this.#session,{type:'CANCEL_ACTIVE',receiptId});
    this.#session=next.session;
    return report(this.#session,'CONTEXT_GENERATION_CANCELLED',{receiptId});
  }
  advance({contextFrame=null}={}){
    if(this.#session.halted) return Promise.resolve(report(this.#session,'HALTED_NO_RESTART'));
    if(this.#session.paused) return Promise.resolve(report(this.#session,'PAUSED'));
    if(!this.#session.active) return Promise.resolve(report(this.#session,'NO_ACTIVE_QUESTION'));
    if(this.#inflight) return this.#inflight.promise;

    const receipt=this.#session.active;
    const input=screenMockInput({text:receipt.text});
    if(input.verdict!=='ALLOW'){
      const next=stepConversation(this.#session,{type:'COMPLETE_ACTIVE',receiptId:receipt.id});
      this.#session=next.session;
      return Promise.resolve(report(this.#session,'INPUT_BLOCKED',{
        receiptId:receipt.id,safetyReason:input.reason
      }));
    }
    const generation=++this.#generation;
    const controller=new AbortController();
    const stale=()=>generation!==this.#generation || controller.signal.aborted ||
      this.#session.halted || this.#session.paused || this.#session.active?.id!==receipt.id;
    const promise=(async()=>{
      try {
        const completion=await this.#port.generate({
          receiptId:receipt.id,text:receipt.text,signal:controller.signal,contextFrame,tone:this.#session.tone
        });
        if(stale()) return report(this.#session,'STALE_REPLY_DISCARDED',{receiptId:receipt.id,mockCalled:true});
        const out=screenMockOutput({prompt:receipt.text,receiptId:receipt.id,completion,contextFrame,tone:this.#session.tone});
        if(out.verdict!=='ALLOW'){
          this.#session=stepConversation(this.#session,{type:'HALT_ALL'}).session;
          return report(this.#session,'OUTPUT_GUARD_HALTED',{
            receiptId:receipt.id,mockCalled:true,safetyReason:out.reason
          });
        }
        const next=stepConversation(this.#session,{type:'COMPLETE_ACTIVE',receiptId:receipt.id});
        if(next.code!=='COMPLETED_WITHOUT_DELIVERY'){
          this.#session=stepConversation(this.#session,{type:'HALT_ALL'}).session;
          return report(this.#session,'CONTROLLER_MISMATCH_HALTED',{receiptId:receipt.id,mockCalled:true});
        }
        this.#session=next.session;
        return report(this.#session,'OFFLINE_PREVIEW_ONLY',{
          receiptId:receipt.id,mockCalled:true,
          previewText:completion.text,safetyReason:out.reason
        });
      } catch {
        if(stale()) return report(this.#session,'STALE_REPLY_DISCARDED',{receiptId:receipt.id,mockCalled:true});
        // Preserve the failed question. A user must explicitly resume/retry,
        // or abandon it; never silently skip it and advance the FIFO queue.
        this.#session=stepConversation(this.#session,{type:'PAUSE'}).session;
        return report(this.#session,'MOCK_PROVIDER_FAILED_PAUSED',{receiptId:receipt.id,mockCalled:true});
      } finally {
        if(this.#inflight?.generation===generation) this.#inflight=null;
      }
    })();
    this.#inflight={controller,generation,promise};
    return promise;
  }
}
