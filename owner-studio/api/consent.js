import {requireOwner,json,fail,errorResponse,needLive} from '../lib/security.js';
import {consentStart,consentAdvance,highTonesEnabled} from '../lib/consent.js';
export default async function handler(req,res){
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  const owner=await requireOwner(req);needLive();
  if(!highTonesEnabled())return fail(res,403,'Elevated tones await separate age, consent and examiner approval');
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const sid=b?.sessionId,mode=b?.mode;
  if(typeof sid!=='string'||typeof mode!=='string')return fail(res,400,'Invalid consent request');
  let result;
  if(b.action==='start')result=consentStart(owner.id,sid,mode);
  else if(b.action==='confirm')result=consentAdvance(owner.id,sid,mode,b.challenge,b.answer);
  else return fail(res,400,'Unknown consent action');
  if(!result)return fail(res,403,'Consent not established; choose a day again');
  return json(res,200,result);
 }catch(e){return errorResponse(res,e);}
}
