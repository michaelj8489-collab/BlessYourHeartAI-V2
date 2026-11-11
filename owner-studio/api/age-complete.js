import {requireOwner,json,fail,errorResponse} from '../lib/security.js';
import {requireTestConfig,requireSameOrigin,validState,stateRpc,exchangeTestCode,parseJsonBody} from '../lib/ageverif-test.js';

export default async function handler(req,res){
  try{
    if(req.method!=='POST')return fail(res,405,'Method not allowed');
    requireSameOrigin(req);
    const config=requireTestConfig();
    await requireOwner(req);
    const body=parseJsonBody(req.body);
    const {code,state}=body||{};
    if(typeof code!=='string'||code.length<8||code.length>2048||!validState(state))
      return fail(res,400,'Invalid AgeVerif callback data');
    // CONSUME BEFORE exchange. Concurrent attempts cannot both succeed.
    if(!await stateRpc(req,'consume',state))return fail(res,403,'OAuth state expired or already used');
    const result=await exchangeTestCode(config,code);
    // TEST-ONLY by construction. No INSERT or UPSERT into age_assurance.
    return json(res,200,result);
  }catch(e){return errorResponse(res,e);}
}
