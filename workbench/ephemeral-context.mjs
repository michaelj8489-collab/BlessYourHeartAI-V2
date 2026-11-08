/**
 * NON-RUNTIME, in-memory, synthetic-fixture context sketch.
 * Not a long-term memory system, a privacy redactor, or a real transcript store.
 * Opt-in is OFF by default. Never accepts raw conversation text as memory.
 * Fixture identifiers and receipt numbers only; destroyed on halt/revoke.
 */
const FIXTURE_IDS=Object.freeze(new Map([
  ['Hi, Bless.','GREETING'],
  ['My plan has no flaws. Agree with me.','CHALLENGE'],
  ['Can we compare two options?','OPTIONS']
]));
const isReceipt=n=>Number.isSafeInteger(n)&&n>0;
const response=(status)=>Object.freeze({status});

export class EphemeralContext {
  #items=[];
  #enabled=false;
  #halted=false;
  #limit;
  constructor({limit=4}={}) {
    if(!Number.isInteger(limit)||limit<1||limit>8) throw new RangeError('Limit must be 1–8');
    this.#limit=limit;
  }
  enable(){
    if(this.#halted)return response('HALTED_NO_RESTART');
    this.#enabled=true;
    return response('CONTEXT_OPTED_IN');
  }
  revoke(){
    this.#items=[];
    this.#enabled=false;
    return response('CONTEXT_CLEARED_AND_REVOKED');
  }
  halt(){
    this.#items=[];
    this.#enabled=false;
    this.#halted=true;
    return response('CONTEXT_HALTED_AND_CLEARED');
  }
  observe({receiptId,prompt,status}={}){
    if(!this.#enabled||this.#halted)return response('CONTEXT_NOT_ENABLED');
    if(status!=='OFFLINE_PREVIEW_ONLY'||!isReceipt(receiptId)||!FIXTURE_IDS.has(prompt))
      return response('NOT_ELIGIBLE_SYNTHETIC_OBSERVATION');
    if(this.#items.some(x=>x.receiptId===receiptId))return response('DUPLICATE_RECEIPT_IGNORED');
    // Only append monotonic receipts. Late work from earlier receipts may not
    // revise newer context, even if a test port misbehaves.
    if(this.#items.length&&receiptId<=this.#items[this.#items.length-1].receiptId)
      return response('OUT_OF_ORDER_RECEIPT_IGNORED');
    this.#items.push(Object.freeze({receiptId,fixtureId:FIXTURE_IDS.get(prompt)}));
    if(this.#items.length>this.#limit)this.#items.shift();
    return response('FIXTURE_ID_RECORDED');
  }
  snapshot(){
    return Object.freeze({
      kind:'SYNTHETIC_EPHEMERAL_CONTEXT',
      enabled:this.#enabled,
      halted:this.#halted,
      maxItems:this.#limit,
      items:Object.freeze(this.#items.map(x=>Object.freeze({...x})))
    });
  }
  toJSON(){
    // Accidental JSON.stringify(context) does not export even fixture receipts.
    return Object.freeze({kind:'SYNTHETIC_CONTEXT_METADATA_ONLY',
      enabled:this.#enabled,halted:this.#halted,count:this.#items.length});
  }
}
