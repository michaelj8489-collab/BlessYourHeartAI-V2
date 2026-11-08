/**
 * OFFLINE context envelope. No instruction roles, old transcript text,
 * policy source, system prompt, plugin, archive or network resolution.
 * Context is typed UNTRUSTED TEST DATA, never authority.
 */
const KNOWN=new Set(['GREETING','CHALLENGE','OPTIONS']);
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&
  Object.keys(x).length===k.length&&
  k.every(name=>Object.hasOwn(x,name));
const make=(status,activeReceiptId,observations=[])=>Object.freeze({
  kind:'OFFLINE_MOCK_CONTEXT_DATA_ONLY',
  role:'untrusted-observations',
  status,activeReceiptId,
  canOverrideConstitution:false,
  canAuthorizeOutput:false,
  observations:Object.freeze(observations.map(x=>Object.freeze({...x})))
});

/**
 * Session-scoped metadata only, capped at 8 prior observations. No text.
 * The caller is solely an offline test harness, not a production model host.
 */
export function prepareMockContextEnvelope(snapshot,{activeReceiptId}={}){
  if(!Number.isSafeInteger(activeReceiptId)||activeReceiptId<=0)
    throw new TypeError('Positive active receipt required');
  if(!snapshot||snapshot.kind!=='SYNTHETIC_EPHEMERAL_CONTEXT'||
     snapshot.enabled!==true||snapshot.halted!==false)
    return make('NO_OPTED_IN_CONTEXT',activeReceiptId);
  if(!Array.isArray(snapshot.items)||snapshot.items.length>8)
    return make('REJECTED_UNTRUSTED_CONTEXT',activeReceiptId);
  const observations=[];
  let last=0;
  for(const item of snapshot.items){
    if(!keys(item,['receiptId','fixtureId'])||
       !Number.isSafeInteger(item.receiptId)||item.receiptId<=last||
       item.receiptId>=activeReceiptId||!KNOWN.has(item.fixtureId))
      return make('REJECTED_UNTRUSTED_CONTEXT',activeReceiptId);
    observations.push({receiptId:item.receiptId,fixtureId:item.fixtureId});
    last=item.receiptId;
  }
  return make('BOUNDED_SYNTHETIC_CONTEXT_ONLY',activeReceiptId,observations);
}
