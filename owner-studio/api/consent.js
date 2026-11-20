import {requireOwner,json,fail,errorResponse} from '../lib/security.js';
import {consentRpc} from '../lib/consent.js';
export default async function handler(req,res){
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  await requireOwner(req);
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  const sid=b?.sessionId;
  // Withdrawal is ALWAYS available, including after the owner closes live
  // access or switches off elevated-mode flags. Fail closed if ledger unreachable.
  if(b?.action==='revoke'){
   const result=await consentRpc(req,{action:'revoke',sessionId:sid});
   return result?.revoked===true?json(res,200,{revoked:true}):
     fail(res,503,'Revocation unconfirmed');
  }
  // Historic revocation remains available. The day-mode grant protocol is retired.
  return fail(res,410,'Southern Week consent modes have been retired');
 }catch(e){return errorResponse(res,e);}
}
