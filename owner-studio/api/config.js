import {json,fail} from '../lib/security.js';
import {highTonesEnabled} from '../lib/consent.js';
export default function handler(req,res){
 if(req.method!=='GET')return fail(res,405,'Method not allowed');
 return json(res,200,{
  supabaseUrl:process.env.SUPABASE_URL||'',
  supabasePublishableKey:process.env.SUPABASE_PUBLISHABLE_KEY||'',
  ownerConfigured:Boolean(process.env.OWNER_EMAIL),
  liveEnabled:process.env.OWNER_LIVE_ENABLED==='true'&&Boolean(process.env.GROQ_API_KEY),
  voiceConfigured:Boolean(process.env.ELEVENLABS_API_KEY&&process.env.ELEVENLABS_VOICE_ID&&process.env.SPEECH_SIGNING_SECRET),
  highTonesEnabled:highTonesEnabled(),
  model:process.env.GROQ_MODEL||'openai/gpt-oss-120b',
  baseline:'V2 production HALT_ALL preserved'
 });
}