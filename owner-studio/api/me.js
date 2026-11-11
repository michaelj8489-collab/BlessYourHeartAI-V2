import {json,requireOwner,errorResponse,fail} from '../lib/security.js';
import {highTonesEnabled,ageAssured} from '../lib/consent.js';
export default async function handler(req,res){
 try{
  if(req.method!=='GET')return fail(res,405,'Method not allowed');
  const user=await requireOwner(req);
  return json(res,200,{
   authorized:true,userId:user.id,
   highTonesEnabled:highTonesEnabled()&&await ageAssured(req)
  });
 }catch(e){return errorResponse(res,e);}
}
