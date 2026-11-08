import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {MOCK_FIXTURE_PROMPTS} from '../workbench/mock-provider.mjs';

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

