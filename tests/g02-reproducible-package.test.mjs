import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {build,RUNTIME_FILES} from '../tools/package.mjs';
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

test('internally consistent rewritten manifest cannot conceal source mutation',async()=>{
  const {root,first,second}=await pair();
  try{
    const path=join(second,'src/offline-app.mjs');
    const modified=Buffer.concat([await readFile(path),Buffer.from('\n// modified\n')]);
    await writeFile(path,modified);
    const manifestPath=join(second,'manifest.json');
    const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
    manifest.files['src/offline-app.mjs']=sha256(modified);
    await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
    await assert.rejects(compareOfflineBuilds({first,second}),/source bytes differ|build outputs differ/);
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

test('same directory may not masquerade as two separate builds',async()=>{
  const {root,first}=await pair();
  try{
    await assert.rejects(compareOfflineBuilds({first,second:first}),/distinct build directories/);
  }finally{await rm(root,{recursive:true,force:true});}
});
