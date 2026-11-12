import {requireOwner,json,fail,errorResponse} from '../lib/security.js';
import {requireAgeverifConfig,requireSameOrigin,newState,stateRpc,ageverifAuthorizationUrl} from '../lib/ageverif-test.js';

export default async function handler(req,res){
  try{
    if(req.method!=='POST')return fail(res,405,'Method not allowed');
    requireSameOrigin(req);
    const config=requireAgeverifConfig();
    await requireOwner(req);
    const state=newState();
    if(!await stateRpc(req,'begin',state))return fail(res,403,'Owner OAuth state could not be created');
    return json(res,200,{redirectUrl:ageverifAuthorizationUrl(config.clientId,config.redirectUri,state)});
  }catch(e){return errorResponse(res,e);}
}
