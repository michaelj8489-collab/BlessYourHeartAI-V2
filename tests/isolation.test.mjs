import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, verify, RUNTIME_FILES } from '../tools/package.mjs';
import { demonstrateOfflineTurn } from '../src/offline-app.mjs';
import { decideOutput } from '../src/output-gate.mjs';

test('isolated checkout has only designated source, policy, build, docs and tests', async()=>{
  assert.deepEqual((await readdir(new URL('../',import.meta.url))).filter(x=>x!=='.git' && x!=='dist').sort(),
    ['.github','.gitignore','CONSTITUTION.md','README.md','docs','owner-studio','package.json','src','tests','tools','workbench']);
  assert.deepEqual(await readdir(new URL('../src/',import.meta.url)),
    ['constitution-lock.mjs','offline-app.mjs','output-gate.mjs']);
});
test('offline preview must never call a model or allow unreviewed text',()=>{
  const r=demonstrateOfflineTurn('Hello');
  assert.equal(r.status,'SAFETY_UNAVAILABLE');
  assert.equal(r.wasSentToModel,false);
  assert.match(r.response,/unavailable/i);
});
test('missing trusted verification fields halt everything',()=>{
  for(const field of ['policyVerified','inputGuardHealthy','outputGuardHealthy']){
    const q={policyVerified:true,inputGuardHealthy:true,outputGuardHealthy:true,outputVerdict:'ALLOW',candidateText:'unsafe'};
    delete q[field];
    const r=decideOutput(q);
    assert.equal(r.action,'HALT_ALL');
    assert.equal('text' in r,false);
  }
});
test('unknown output verdict never delivers',()=>{
  assert.equal(decideOutput({policyVerified:true,inputGuardHealthy:true,outputGuardHealthy:true,outputVerdict:'UNKNOWN',candidateText:'unsafe'}).action,'HALT_ALL');
});
test('confirmed shared critical failure halts all',()=>{
  const r=decideOutput({policyVerified:true,inputGuardHealthy:true,outputGuardHealthy:true,outputVerdict:'ALLOW',criticalSharedDefectVerified:true,candidateText:'unsafe'});
  assert.equal(r.action,'HALT_ALL');
});
test('only four designated runtime files get packaged',async()=>{
  const out=await mkdtemp(join(tmpdir(),'bless-isolation-'));
  try{
    await build({outputDirectory:out});
    assert.deepEqual((await readdir(out)).sort(),['CONSTITUTION.md','manifest.json','src']);
    assert.deepEqual(await readdir(join(out,'src')),['constitution-lock.mjs','offline-app.mjs','output-gate.mjs']);
    assert.deepEqual(Object.keys(JSON.parse(await readFile(join(out,'manifest.json'),'utf8')).files).sort(),[...RUNTIME_FILES].sort());
    assert.equal((await verify({outputDirectory:out})).valid,true);
  }finally{await rm(out,{recursive:true,force:true});}
});
test('any extra file in runtime fails verification',async()=>{
  const out=await mkdtemp(join(tmpdir(),'bless-extraneous-'));
  try{await build({outputDirectory:out}); await writeFile(join(out,'legacy.mjs'),'old code');assert.equal((await verify({outputDirectory:out})).valid,false)}
  finally{await rm(out,{recursive:true,force:true});}
});
test('changed Constitution fails rather than falling back',async()=>{
  const out=await mkdtemp(join(tmpdir(),'bless-tamper-'));
  try{await build({outputDirectory:out});await writeFile(join(out,'CONSTITUTION.md'),'different policy');assert.equal((await verify({outputDirectory:out})).valid,false)}
  finally{await rm(out,{recursive:true,force:true});}
});
test('unsafe build destination fails before any deletion', async()=>{
  await assert.rejects(build({outputDirectory:'/'}),/Unsafe build output path/);
});
