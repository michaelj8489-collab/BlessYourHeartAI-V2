import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const section=(from,to)=>{
 const a=main.indexOf(from),b=main.indexOf(to,a+from.length);
 assert.ok(a>=0&&b>a,'expected source section');
 return main.slice(a,b);
};

test('thinking indicator is local, transient, and accessible',()=>{
 const helper=section('function appendThinkingBubble(container){','function render(');
 assert.match(helper,/document\.createElement\('article'\)/);
 assert.match(helper,/className='bubble assistant bubble-thinking'/);
 assert.match(helper,/setAttribute\('role','status'\)/);
 assert.match(helper,/aria-hidden','true'/);
 assert.doesNotMatch(helper,/message\.content|answer\.text|fetch\(/);
 assert.match(html,/id="messages"[^>]*aria-live="polite"/);
});

test('approved answer animates only AFTER independent server review',()=>{
 const send=section('async function send(){','async function playAudio(payload){');
 const approved=send.indexOf("if(answer?.reviewed!==true");
 const pair=send.indexOf("session.messages.push({role:'user',content:text},");
 const release=send.indexOf("render({animateLatestReply:true})");
 assert.ok(approved>=0&&pair>approved&&release>pair,'display follows server-reviewed flag and transactional pair');
 assert.match(send,/st\.pendingTurn=\{sessionId:session\.id,text,epoch\}/);
 assert.ok(send.indexOf('st.pendingTurn={')<send.indexOf('render();status(\'Bless is examining'));
 assert.match(send,/catch\(err\)\{if\(st\.epoch===epoch\)\{[\s\S]*?st\.pendingTurn=null;[\s\S]*?render\(\);status\(err\.message\)/);
});

test('only the new assistant bubble gets a one-time animation',()=>{
 const render=section('function render({animateLatestReply=false}={}){','async function bearer(){');
 assert.match(render,/message\.role==='assistant'/);
 assert.match(render,/i===current\.messages\.length-1/);
 assert.match(render,/bubble\.classList\.add\('bubble-arrive'\)/);
 assert.match(render,/if\(st\.pendingTurn\?\.sessionId===current\.id&&st\.pendingTurn\.epoch===st\.epoch\)/);
 assert.match(render,/appendThinkingBubble\(panel\)/);
 assert.doesNotMatch(render,/response\.text|fetch\(/);
});

test('STOP removes pending indicator and invalidates stale replies',()=>{
 const stop=section('function stop(){','function offerRecoverableTurn(){');
 assert.match(stop,/st\.epoch\+\+/);
 assert.match(stop,/st\.pendingTurn=null/);
 assert.match(stop,/querySelector\('\.bubble-thinking'\)\?\.remove\(\)/);
 assert.match(stop,/st\.abort\.abort\(\)/);
});

test('CSS has bounded entrance, visible thinking state, reduced motion override',()=>{
 assert.match(css,/\.bubble\.assistant\.bubble-arrive\s*\{/);
 assert.match(css,/animation:bless-reply-arrive 380ms/);
 assert.match(css,/@keyframes bless-reply-arrive/);
 assert.match(css,/\.bubble\.assistant\.bubble-thinking\s*\{/);
 assert.match(css,/@keyframes bless-thinking-dot/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{[\s\S]*?\.bubble\.assistant\.bubble-arrive,\.thinking-dots span\{[\s\S]*?animation:none!important/);
});
