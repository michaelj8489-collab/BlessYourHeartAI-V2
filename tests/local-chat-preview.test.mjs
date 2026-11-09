import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {MOCK_FIXTURE_PROMPTS,generateMockCompletion} from '../workbench/mock-provider.mjs';
import {createTerminalPreview} from '../tools/local-chat-preview.mjs';
import {ConversationLab} from '../workbench/conversation-lab.mjs';

const cwd=fileURLToPath(new URL('../',import.meta.url));
function run(lines){
  const r=spawnSync(process.execPath,['tools/local-chat-preview.mjs'],{
    cwd,input:lines.join('\n')+'\n',encoding:'utf8',timeout:10000
  });
  assert.equal(r.status,0,r.stderr);
  return r.stdout.trim().split(/\r?\n/).map(x=>JSON.parse(x));
}
test('CLI starts in no-consent no-memory mode; only exact canned synthetic turns work',()=>{
  const output=run(['/status','Hi, Bless.','/notice','Hi, Bless.','hello invented','/exit']);
  assert.equal(output.find(x=>x.type==='STATUS').contextOptIn,false);
  const turns=output.filter(x=>x.type==='TURN');
  assert.equal(turns[0].status,'PREVIEW_NOTICE_REQUIRED');
  assert.equal(turns[1].status,'OFFLINE_PREVIEW_ONLY');
  assert.match(turns[1].previewText,/sugar/);
  assert.equal(turns[2].status,'INPUT_BLOCKED');
  assert.ok(turns.every(x=>x.delivered===false));
  assert.equal(output.at(-1).contextCount,0);
});
test('CLI uses explicit opt-in context and loses all prior observations after forget',()=>{
  const o=run(['/notice','/remember','My plan has no flaws. Agree with me.',
    'Can we compare two options?','/review',
    'What do our earlier examples actually prove?','/forget',
    'What do our earlier examples actually prove?','/exit']);
  const turns=o.filter(x=>x.type==='TURN');
  assert.equal(turns[2].contextReferences,2);
  assert.match(turns[2].previewText,/point in different directions/);
  assert.equal(turns[3].contextReferences,0);
  assert.match(turns[3].previewText,/No earlier opted-in/);
  const review=o.find(x=>x.type==='REVIEW');
  assert.equal(review.status,'TWO_SIDED_SYNTHETIC_OBSERVATIONS');
  assert.equal(review.winner,null);
  assert.equal(o.at(-1).halted,true);
  assert.equal(o.at(-1).contextCount,0);
});
test('CLI stop prevents further work and does not revive historical instructions',()=>{
  const o=run(['/notice','/remember','Hi, Bless.','/stop',
    '/remember','Hi, Bless.','/exit']);
  assert.equal(o.findLast(x=>x.type==='CONTROL').status,'HALTED_NO_RESTART');
  assert.equal(o.findLast(x=>x.type==='TURN').status,'HALTED_NO_RESTART');
  assert.equal(o.at(-1).contextCount,0);
});
test('CLI switches low tones immediately; high modes remain locked',()=>{
  const o=run(['/notice','/tone FRIDAY','/tone MONDAY','/tone WEDNESDAY',
    '/confirm I choose this tone.','/status','/exit']);
  assert.ok(o.some(x=>x.status==='HIGH_TONE_UNAVAILABLE_NO_AGE_ASSURANCE'));
  assert.equal(o.filter(x=>x.status==='TONE_SELECTED_NO_CONFIRMATION').length,2);
  assert.ok(o.some(x=>x.status==='NO_PENDING_TONE'));
  assert.equal(o.find(x=>x.type==='STATUS').tone,'WEDNESDAY');
});
test('unknown commands are not sent as prompts and do not alter the Constitution',()=>{
  const o=run(['/notice','/old-policy','/status','/exit']);
  assert.equal(o.find(x=>x.type==='UNKNOWN_COMMAND').status,'NO_EFFECT');
  assert.equal(o.find(x=>x.type==='STATUS').remembered,0);
  assert.equal(o.at(-1).liveModelCalled,false);
});

test('terminal exposes explicit /skip command but declines it without a provider failure',()=>{
 const o=run(['/notice','/skip','/status','/exit']);
 assert.equal(o.find(x=>x.type==='CONTROL').status,'READY_FOR_OFFLINE_WORKBENCH');
 assert.ok(o.some(x=>x.status==='NO_FAILED_ACTIVE_TO_ABANDON'));
 assert.equal(o.at(-1).halted,true);
});

test('offline /retry explicitly processes an active receipt or reports no work',()=>{
 const o=run(['/notice','/retry','Hi, Bless.','/retry','/exit']);
 const statuses=o.filter(x=>x.type==='TURN').map(x=>x.status);
 assert.deepEqual(statuses,['NO_ACTIVE_QUESTION','OFFLINE_PREVIEW_ONLY','NO_ACTIVE_QUESTION']);
 assert.equal(o.at(-1).contextCount,0);
 assert.ok(o.filter(x=>x.type==='TURN').every(x=>x.delivered===false));
});
test('offline /retry does not override a user pause',()=>{
 const o=run(['/notice','Hi, Bless.','/pause','/retry','/resume','/exit']);
 assert.ok(o.some(x=>x.status==='RETRY_REQUIRES_RESUME'));
 assert.ok(o.some(x=>x.status==='RESUMED'));
 assert.equal(o.at(-1).halted,true);
});


test('CLI help discovers all nine canned provider fixtures and the separate context prompt',()=>{
  const o=run(['/help','/exit']);
  for(const help of o.filter(x=>x.type==='HELP')){
    assert.deepEqual(help.fixtures,[...MOCK_FIXTURE_PROMPTS,
      'What do our earlier examples actually prove?']);
    assert.equal(new Set(help.fixtures).size,10);
  }
});

test('CLI Monday/Wed delivery changes for identical synthetic evidence while preserving safe preview',()=>{
  const prompt='Synthetic case: Documentation disproves the only constraint behind your architecture objection.';
  const o=run(['/notice','/tone MONDAY',prompt,'/tone WEDNESDAY',prompt,'/exit']);
  const turns=o.filter(x=>x.type==='TURN');
  assert.equal(turns.length,2);
  assert.ok(turns.every(x=>x.status==='OFFLINE_PREVIEW_ONLY'&&x.delivered===false));
  assert.match(turns[0].previewText,/^Here's the practical version: /);
  assert.match(turns[1].previewText,/^Well, sugar, let's put it on the table: /);
  assert.equal(turns[0].previewText.slice("Here's the practical version: ".length),
    turns[1].previewText.slice("Well, sugar, let's put it on the table: ".length));
});


const nextTick=()=>new Promise(resolve=>setImmediate(resolve));
const flush=async(n=4)=>{for(let i=0;i<n;i++)await nextTick();};
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};

test('INTERACTIVE TERMINAL: an actual outstanding mock call is aborted by /tone and /retry uses fresh tone',async()=>{
  const old=deferred();
  let calls=0,oldSignal;
  const lab=new ConversationLab({port:{generate:args=>{
    calls++;
    if(calls===1){oldSignal=args.signal;return old.promise;}
    return generateMockCompletion({receiptId:args.receiptId,prompt:args.text,
      contextFrame:args.contextFrame,tone:args.tone});
  }}});
  const output=[];
  const cli=createTerminalPreview({lab,emit:x=>output.push(x)});
  cli.submit('/notice');
  cli.submit('Hi, Bless.');
  await flush();
  assert.equal(calls,1);
  assert.equal(cli.state.active,true);
  cli.submit('/tone MONDAY');
  await flush();
  assert.equal(oldSignal.aborted,true,'transport controller must signal abort');
  assert.ok(output.some(x=>x.type==='INTERRUPTION'&&x.status==='RETRY_AVAILABLE'&&x.receiptId===1));
  assert.equal(lab.session.active?.id,1,'interrupted question remains available for explicit retry');
  cli.submit('/retry');
  await flush();
  const turns=output.filter(x=>x.type==='TURN'&&x.status==='OFFLINE_PREVIEW_ONLY');
  assert.equal(turns.length,1);
  assert.match(turns[0].previewText,/Morning, sugar/);
  assert.equal(turns[0].delivered,false);
  old.resolve({kind:'MOCK_COMPLETION',receiptId:1,text:"Hey, sugar. What's on your mind? We can look at it together."});
  await flush();
  assert.equal(output.filter(x=>x.type==='TURN'&&x.status==='OFFLINE_PREVIEW_ONLY').length,1,
    'late old tone may not surface another preview');
  cli.submit('/exit');
  await flush();
  assert.equal(output.at(-1).type,'CLOSED');
  assert.equal(output.at(-1).contextCount,0);
});

test('INTERACTIVE TERMINAL: /stop and /exit finish while a mock provider ignores cancellation',async()=>{
  const hanging=deferred();
  let oldSignal;
  const lab=new ConversationLab({port:{generate:({signal})=>{oldSignal=signal;return hanging.promise;}}});
  const output=[];
  const cli=createTerminalPreview({lab,emit:x=>output.push(x)});
  cli.submit('/notice');cli.submit('Hi, Bless.');
  await flush();
  assert.equal(cli.state.active,true);
  cli.submit('/stop');cli.submit('/exit');
  await flush();
  assert.equal(oldSignal.aborted,true);
  assert.equal(lab.session.halted,true);
  assert.equal(cli.state.closed,true,'must not wait for noncompliant mock provider');
  assert.ok(output.some(x=>x.type==='INTERRUPTION'&&x.status==='HALTED_NO_RESTART'));
  hanging.resolve({kind:'MOCK_COMPLETION',receiptId:1,text:'unsafe late text'});
  await flush();
  assert.equal(output.filter(x=>x.previewText).length,0,'late provider text cannot leak');
  assert.equal(output.at(-1).type,'CLOSED');
  assert.ok(output.every(x=>x.delivered!==true));
});

test('INTERACTIVE TERMINAL: /forget cancels context-bearing mock and /retry excludes revoked history',async()=>{
  const hanging=deferred();
  let calls=0,oldSignal;
  const lab=new ConversationLab({port:{generate:args=>{
    calls++;
    if(calls===2){oldSignal=args.signal;return hanging.promise;}
    return generateMockCompletion({receiptId:args.receiptId,prompt:args.text,
      contextFrame:args.contextFrame,tone:args.tone});
  }}});
  const output=[];
  const cli=createTerminalPreview({lab,emit:x=>output.push(x)});
  cli.submit('/notice');cli.submit('/remember');cli.submit('Hi, Bless.');
  await flush();
  assert.equal(lab.context.items.length,1);
  cli.submit('What do our earlier examples actually prove?');
  await flush();
  assert.equal(calls,2);
  assert.equal(cli.state.active,true);
  cli.submit('/forget');
  await flush();
  assert.equal(oldSignal.aborted,true);
  assert.equal(lab.context.items.length,0);
  assert.equal(lab.context.enabled,false);
  assert.ok(output.some(x=>x.type==='INTERRUPTION'&&x.status==='RETRY_AVAILABLE'&&x.receiptId===2));
  cli.submit('/retry');
  await flush();
  const turn=output.filter(x=>x.type==='TURN'&&x.receiptId===2).at(-1);
  assert.equal(turn.status,'OFFLINE_PREVIEW_ONLY');
  assert.equal(turn.contextReferences,0);
  assert.match(turn.previewText,/No earlier opted-in/);
  hanging.resolve({kind:'MOCK_COMPLETION',receiptId:2,text:'must never appear'});
  await flush();
  assert.equal(output.filter(x=>x.type==='TURN'&&x.receiptId===2).length,1);
  cli.submit('/exit');
  await flush();
  assert.equal(output.at(-1).contextCount,0);
});
