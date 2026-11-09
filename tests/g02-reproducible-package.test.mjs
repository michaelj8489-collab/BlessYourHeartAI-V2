import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {build,verify,RUNTIME_FILES} from '../tools/package.mjs';
import {auditReproducibleOfflinePackage,compareOfflineBuilds}
  from '../tools/reproducible-package-audit.mjs';
import {decideOutput} from '../src/output-gate.mjs';

async function pair(){
  const root=await mkdtemp(join(tmpdir(),'BlessYourHeartAI-g02-test-'));
  const first=join(root,'first'),second=join(root,'second');
  await build({outputDirectory:first});
  await build({outputDirectory:second});
  return {root,first,second};
}
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');

test('two independent packaging invocations produce byte-identical closed artifacts',async()=>{
  const result=await auditReproducibleOfflinePackage();
  assert.equal(result.identical,true);
  assert.equal(result.inspectedFiles,RUNTIME_FILES.length+1);
  assert.match(result.artifactSha256,/^[a-f0-9]{64}$/);
  assert.equal(result.externallyTrusted,false);
  assert.equal(result.independentReproduction,false);
  assert.equal(result.releaseAuthorized,false);
  assert.equal(decideOutput(result).action,'HALT_ALL');
});

test('comparative audit detects a modified package file',async()=>{
  const {root,first,second}=await pair();
  try{
    await writeFile(join(second,'src/offline-app.mjs'),'tampered byte');
    await assert.rejects(compareOfflineBuilds({first,second}),/verification failed/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('matching forged packages with rewritten manifests still differ from checked-out source',async()=>{
  const {root,first,second}=await pair();
  try{
    for(const directory of [first,second]){
      const path=join(directory,'src/offline-app.mjs');
      const modified=Buffer.concat([await readFile(path),Buffer.from('\n// modified\n')]);
      await writeFile(path,modified);
      const manifestPath=join(directory,'manifest.json');
      const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
      manifest.files['src/offline-app.mjs']=sha256(modified);
      await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
      assert.equal((await verify({outputDirectory:directory})).valid,true);
    }
    // The packages and both manifests now match each other byte-for-byte.
    // Only the checked-out source comparison can reject this pair.
    await assert.rejects(compareOfflineBuilds({first,second}),
      /source bytes differ from package: src\/offline-app\.mjs/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('manifest-only byte drift is rejected even if each individual manifest verifies',async()=>{
  const {root,first,second}=await pair();
  try{
    const manifestPath=join(second,'manifest.json');
    const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
    await writeFile(manifestPath,JSON.stringify(manifest)+'\n');
    await assert.rejects(compareOfflineBuilds({first,second}),/build outputs differ/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('extra artifact entries are forbidden during repeatability comparison',async()=>{
  const {root,first,second}=await pair();
  try{
    await writeFile(join(second,'unexpected-file.txt'),'wrong artifact');
    await assert.rejects(compareOfflineBuilds({first,second}),/verification failed/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('direct directory symlink cannot masquerade as a separate package build',async()=>{
  const {root,first}=await pair();
  try{
    const alias=join(root,'alias-to-first');
    await symlink(first,alias,'dir');
    await assert.rejects(compareOfflineBuilds({first,second:alias}),
      /symlinked build directory|distinct build directories/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('symlinked parent path cannot masquerade as a second package build',async()=>{
  const {root,first}=await pair();
  try{
    const parentAlias=join(root,'alias-parent');
    await symlink(root,parentAlias,'dir');
    await assert.rejects(compareOfflineBuilds({
      first,second:join(parentAlias,'first')
    }),/distinct build directories/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('same directory may not masquerade as two separate builds',async()=>{
  const {root,first}=await pair();
  try{
    await assert.rejects(compareOfflineBuilds({first,second:first}),/distinct build directories/);
  }finally{await rm(root,{recursive:true,force:true});}
});
