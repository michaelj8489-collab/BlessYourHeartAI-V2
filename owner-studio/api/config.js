import {json,fail} from '../lib/security.js';
import {selectedGeminiMainModel} from '../lib/gemini-main.js';
export default function handler(req,res){
 if(req.method!=='GET')return fail(res,405,'Method not allowed');
 const useGemini=process.env.MAIN_PROVIDER==='gemini';
 let model;
 try{model=useGemini?selectedGeminiMainModel():
  process.env.GROQ_MODEL||'openai/gpt-oss-120b';}
 catch{return fail(res,503,'MAIN model configuration invalid');}
 return json(res,200,{
  supabaseUrl:process.env.SUPABASE_URL||'',
  supabasePublishableKey:process.env.SUPABASE_PUBLISHABLE_KEY||'',
  ownerConfigured:Boolean(process.env.OWNER_EMAIL),
  // UI discovery flag only; /api/chat always re-verifies owner and this gate.
  abTestEnabled:process.env.BLESS_AB_TEST_ENABLED==='true'&&process.env.OWNER_LIVE_ENABLED==='true',
  liveEnabled:process.env.OWNER_LIVE_ENABLED==='true'&&Boolean(process.env.GROQ_API_KEY),
  voiceConfigured:Boolean(process.env.ELEVENLABS_API_KEY&&process.env.ELEVENLABS_VOICE_ID&&process.env.SPEECH_SIGNING_SECRET),
  // A public unauthenticated endpoint cannot prove an owner's age.
  ageverifMode:process.env.AGEVERIF_ENV==='test'?'TEST':
    process.env.AGEVERIF_ENV==='live'&&process.env.AGEVERIF_LIVE_WRITE_ENABLED==='true'?'LIVE':'OFF',
  mainProvider:useGemini?'gemini':'groq',
  model,
  baseline:'V2 production HALT_ALL preserved'
 });
}
