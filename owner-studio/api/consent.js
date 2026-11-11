import {requireOwner,json,fail,errorResponse,needLive} from '../lib/security.js';
import {consentRpc,ageAssured,highTonesEnabled} from '../lib/consent.js';
export default async function handler(req,res){
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  await requireOwner(req);
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const sid=b?.sessionId,mode=b?.mode;
  // Withdrawal is ALWAYS available, including after the owner closes live
  // access or switches off elevated-mode flags. Fail closed if ledger unreachable.
  if(b?.action==='revoke'){
   const result=await consentRpc(req,{action:'revoke',sessionId:sid});
   return result?.revoked===true?json(res,200,{revoked:true}):
     fail(res,503,'Revocation unconfirmed');
  }
  needLive();
  if(!highTonesEnabled()||!await ageAssured(req))
   return fail(res,403,'Elevated tones await reviewed security and verified adult age assurance');
  let result;
  if(b?.action==='start')result=await consentRpc(req,{action:'start',sessionId:sid,mode});
  else if(b?.action==='confirm')result=await consentRpc(req,{
   action:'confirm',sessionId:sid,mode,challenge:b.challenge,answer:b.answer
  });
  else return fail(res,400,'Unknown consent action');
  if(!result)return fail(res,403,'Consent not established; choose a day again');
  return json(res,200,result);
 }catch(e){return errorResponse(res,e);}
}
