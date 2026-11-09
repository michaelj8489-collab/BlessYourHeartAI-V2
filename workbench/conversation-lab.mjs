/**
 * User-experience experiment only; NOT production application.
 * No durable memory, data store, model API, logging or output delivery.
 * Memory records only recognized fixture IDs after a safely completed
 * offline preview, never raw input/output text.
 */
import {AsyncMockWorkbench} from './async-mock-host.mjs';
import {EphemeralContext} from './ephemeral-context.mjs';
import {reviewFixtureEvidence} from './two-sided-fixture-review.mjs';
import {prepareMockContextEnvelope} from './mock-context-envelope.mjs';

const action=(status,snapshot,receiptId=null)=>Object.freeze({status,context:snapshot,
  receiptId,liveModelCalled:false,delivered:false});

export class ConversationLab {
  #host;
  #context;
  #pendingTurn=null;
  constructor({contextLimit=4,port}={}){
    // Port injection is test-only, and still passes independent exact-match
    // screening; it cannot authorize real model output or runtime delivery.
    this.#host=new AsyncMockWorkbench(port===undefined?{}:{port});
    this.#context=new EphemeralContext({limit:contextLimit});
  }
  get session(){return this.#host.session;}
  get context(){return this.#context.snapshot();}
  dispatch(event){
    if(!event||typeof event.type!=='string')
      throw new TypeError('Explicit event required');
    if(event.type==='ENABLE_CONTEXT'){
      if(this.#host.session.halted)return action('HALTED_NO_RESTART',this.context);
      if(!this.#host.session.noticeAcknowledged)
        return action('PREVIEW_NOTICE_REQUIRED',this.context);
      return action(this.#context.enable().status,this.context);
    }
    if(event.type==='REVOKE_CONTEXT'){
      // Memory revocation should not delete a question. Only interrupt a
      // model call if it actually consumed earlier opted-in observations.
      // An unrelated, context-free question is left to finish normally.
      const revoked=this.#context.revoke();
      const invalidated=this.#host.invalidateContextGenerationIfUsed();
      if(invalidated.status==='CONTEXT_GENERATION_INVALIDATED_FOR_RETRY')
        this.#pendingTurn=null;
      // Expose only the cancelled receipt ID, never private context data,
      // so the offline CLI can acknowledge cancellation and offer /retry.
      return action(revoked.status,this.context,invalidated.receiptId);
    }
    // An attempt to bypass the context ledger via unrelated control fields
    // never changes memory. HALT_ALL destroys the session evidence references.
    const oldTone=this.#host.session.tone;
    const out=this.#host.dispatch(event);
    if(event.type==='PAUSE'||event.type==='HALT_ALL'||this.#host.session.tone!==oldTone)
      this.#pendingTurn=null;
    if(this.#host.session.halted) this.#context.halt();
    // Preserve confirmed failed receipt identity from the mock host for
    // UI acknowledgements; never use this metadata to complete a receipt.
    return action(out.status,this.context,out.receiptId);
  }
  advance(){
    // Sharing the SAME post-processing promise prevents duplicate observation
    // and inconsistent consumer results for simultaneous advance callers.
    if(this.#pendingTurn)return this.#pendingTurn;
    const task=this.#advanceOnce();
    const wrapped=task.finally(()=>{
      if(this.#pendingTurn===wrapped)this.#pendingTurn=null;
    });
    this.#pendingTurn=wrapped;
    return wrapped;
  }
  async #advanceOnce(){
    const active=this.#host.session.active;
    const atStart=active?prepareMockContextEnvelope(this.context,{activeReceiptId:active.id}):null;
    const out=await this.#host.advance({contextFrame:atStart});
    // A failed output check may HALT the host internally, not via dispatch.
    // Clear consented evidence on *every* path to the terminal halted state.
    if(this.#host.session.halted) this.#context.halt();
    const observation=active&&out.receiptId===active.id?
      this.#context.observe({
        receiptId:out.receiptId,prompt:active.text,status:out.status
      }):Object.freeze({status:'NO_MATCHING_ACTIVE_RECEIPT'});
    return Object.freeze({
      status:out.status,receiptId:out.receiptId,
      // Diagnostic text stays in the workbench result only, never in memory.
      previewText:out.previewText,
      observation:observation.status,
      // Revoke/halt during an outstanding turn removes any earlier context
      // view from its diagnostic result; old metadata cannot resurface.
      contextFrame:out.status==='OFFLINE_PREVIEW_ONLY' && this.context.enabled &&
        !this.context.halted ? atStart : (active ?
        prepareMockContextEnvelope({...this.context,enabled:false},{activeReceiptId:active.id}) : null),
      context:this.context,liveModelCalled:false,delivered:false
    });
  }
  review(){return reviewFixtureEvidence(this.context);}
}
