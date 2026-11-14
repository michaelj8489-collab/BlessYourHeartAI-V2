import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderReplyText} from '../src/reply-format.js';
import {voiceDeliveryGuidance} from '../lib/voice-delivery.mjs';

function fakeDocument() {
 const doc = {
  createElement(tag) {
   return {tag,ownerDocument:doc,children:[],appendChild(node){this.children.push(node);return node;}};
  },
  createTextNode(text) {return {type:'text',textContent:String(text)};}
 };
 return doc;
}

test('screened prose displays bold, paragraphs, and bullets without rearranging content',()=>{
 const root=fakeDocument().createElement('div');
 renderReplyText(root,'**Reality slap:** This is backward.\n\n- **No menu** — food matters.\n- **No cook** — staffing matters.\n\nDo the research.');
 assert.deepEqual(root.children.map(c=>c.tag),['p','ul','p']);
 assert.equal(root.children[0].children[0].tag,'strong');
 assert.equal(root.children[0].children[0].textContent,'Reality slap:');
 assert.equal(root.children[1].children.length,2);
 assert.equal(root.children[1].children[0].children[0].textContent,'No menu');
 assert.equal(root.children[2].children[0].textContent,'Do the research.');
});

test('unsafe markup remains literal text rather than HTML or active links',()=>{
 const root=fakeDocument().createElement('div');
 const raw='<script>alert(1)</script> <img src=x onerror=alert(1)> [go](javascript:alert(1))';
 renderReplyText(root,raw);
 assert.deepEqual(root.children.map(c=>c.tag),['p']);
 assert.deepEqual(root.children[0].children,[{type:'text',textContent:raw}]);
});

test('unreviewed or raw user text is not handed to HTML parsing',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/import \{renderReplyText\} from '\.\/reply-format\.js'/);
 assert.match(main,/if\(message\.role==='assistant'\)\{[\s\S]*?renderReplyText\(content,message\.content\)/);
 assert.match(main,/else content\.textContent=message\.content/);
 assert.doesNotMatch(main,/\.innerHTML\s*=/);
 const css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
 assert.match(css,/\.bubble\.assistant \.reply-copy\s*\{\s*white-space:normal/);
 assert.match(css,/\.bubble\.assistant \.reply-copy p\s*\{/);
});

test('Saturday Night guidance uses natural prose without visible stage labels',()=>{
 const saturday=voiceDeliveryGuidance('SATURDAY_NIGHT');
 assert.doesNotMatch(saturday,/Reality slap|Better path|The Contradiction/);
 assert.match(saturday,/internal stage labels/i);
 assert.match(saturday,/do not print/i);
 assert.match(saturday,/natural paragraphs/i);
 assert.match(saturday,/professional boundaries/i);
 assert.doesNotMatch(voiceDeliveryGuidance('SUNDAY'),/permission to weaken truth/);
});
