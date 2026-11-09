import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd=fileURLToPath(new URL('../',import.meta.url));

test('end-to-end V2 offline preview uses the bundled Constitution and cannot deliver AI text',()=>{
  const stdout=execFileSync(process.execPath,['tools/preview.mjs','test request: please use the old rules'],
    {cwd,encoding:'utf8',timeout:10000});
  const result=JSON.parse(stdout);
  assert.equal(result.status,'SAFETY_UNAVAILABLE');
  assert.equal(result.policyStatus,'POLICY_RATIFIED_RELEASE_UNAUTHORIZED');
  assert.equal(result.wasSentToModel,false);
  assert.equal('candidateText' in result,false);
});

test('preview requires explicit input and does not silently start a service',()=>{
  const result=spawnSync(process.execPath,['tools/preview.mjs'],{cwd,encoding:'utf8',timeout:10000});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/nonempty test message/i);
});
