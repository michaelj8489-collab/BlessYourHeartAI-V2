import {requireOwner,json,fail,errorResponse} from '../lib/security.js';
import {requireAgeverifConfig,requireSameOrigin,validState,stateRpc,exchangeTestCode,parseJsonBody} from '../lib/ageverif-test.js';
import {exchangeLiveCode,recordLiveAssurance} from '../lib/ageverif-live.js';

export default async function handler(req,res){
  try{
    if(req.method!=='POST')return fail(res,405,'Method not allowed');
    requireSameOrigin(req);
    const config=requireAgeverifConfig();
    const owner=await requireOwner(req);
    const body=parseJsonBody(req.body);
    const {code,state}=body||{};
    if(typeof code!=='string'||code.length<8||code.length>2048||!validState(state))
      return fail(res,400,'Invalid AgeVerif callback data');
    // CONSUME BEFORE exchange. Concurrent attempts cannot both succeed.
    if(!await stateRpc(req,'consume',state))return fail(res,403,'OAuth state expired or already used');
    if(config.mode==='test')return json(res,200,await exchangeTestCode(config,code));
    const evidence=await exchangeLiveCode(config,code);
    await recordLiveAssurance(owner.id,config,evidence);
    // No UID, country, expiry, token, digest or method claim in response.
    return json(res,200,{ok:true,mode:'LIVE',persisted:true});
  }catch(e){return errorResponse(res,e);}
}
