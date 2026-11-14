// Browser popup bridge only. This route never exchanges codes or writes to the DB.
import {randomBytes} from 'node:crypto';
import {requireAgeverifConfig,validState} from '../lib/ageverif-test.js';

function embeddedJson(value){
  return JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e')
    .replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
}
export default function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  const nonce=randomBytes(18).toString('base64');
  res.setHeader('Content-Security-Policy',
    `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`);
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.method!=='GET'){res.statusCode=405;return res.end('Method not allowed');}
  let config;
  try{config=requireAgeverifConfig();}catch{res.statusCode=503;return res.end('Age verification unavailable');}
  const u=new URL(req.url,'https://blessyourheartai.live');
  const code=u.searchParams.get('code'),state=u.searchParams.get('state');
  const valid=typeof code==='string' && code.length>=8 && code.length<=2048 && validState(state);
  res.statusCode=valid?200:400;
  const message=valid?'Return to Bless Owner Studio to complete the TEST check.':'Age verification did not complete. Please retry from Bless Owner Studio.';
  const script=valid?`const payload=${embeddedJson({type:config.mode==='live'?'bless:ageverif:live-callback':'bless:ageverif:test-callback',code,state})};
let delivered=false;
try {
  // Channel works even when cross-origin opener policy severed window.opener.
  if(typeof BroadcastChannel==='function') {
    const channel=new BroadcastChannel('${config.mode==='live'?'bless_ageverif_live':'bless_ageverif_test'}');
    channel.postMessage(payload);
    setTimeout(()=>channel.close(),1500);
    delivered=true;
  }
} catch { /* Fail closed: the owner tab still requires a bearer JWT. */ }
try {
  if(window.opener && !window.opener.closed) {
    window.opener.postMessage(payload,window.location.origin);
    delivered=true;
  }
} catch { /* COOP may sever the popup's opener. */ }
document.getElementById('message').textContent=delivered
  ?'Return to the owner tab to finish the TEST check.'
  :'Could not reach the owner tab. Close this window and retry from Bless.';
if(delivered) setTimeout(()=>window.close(),2200);`:'';
  return res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>AgeVerif TEST return</title></head><body><p id="message">${message}</p><script nonce="${nonce}">${script}</script></body></html>`);
}
