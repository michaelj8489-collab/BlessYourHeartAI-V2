import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {MODULE_PATHS,EXPECTED_RUNTIME_IMPORTS,
  auditStaticModuleGraph,validateStaticModuleGraph}
  from '../tools/module-graph-audit.mjs';
import {decideOutput} from '../src/output-gate.mjs';

async function baseline(){
  const entries=await Promise.all(MODULE_PATHS.map(async path=>[
    path,await readFile(new URL('../'+path,import.meta.url),'utf8')
  ]));
  return Object.fromEntries(entries);
}
const changed=(source,path,replacement)=>({...source,[path]:replacement});

test('all allowlisted ESM syntax and static dependencies parse; runtime graph is exact',async()=>{
  const full=await auditStaticModuleGraph();
  assert.equal(full.valid,true);
  assert.equal(full.inspectedEsmFiles,MODULE_PATHS.length);
  assert.ok(full.staticImportEdges>0);
  assert.deepEqual(full.runtimeImportSignatures['src/offline-app.mjs'],
    [...EXPECTED_RUNTIME_IMPORTS['src/offline-app.mjs']].sort());
  assert.deepEqual(full.runtimeImportSignatures['src/output-gate.mjs'],[]);
  assert.equal(full.externallyTrusted,false);
  assert.equal(full.releaseAuthorized,false);
  assert.match(full.method,/NOT_COMPLETE_AST_OR_DYNAMIC_GRAPH/);
  assert.equal(decideOutput({sourceGraph:full,approved:true}).action,'HALT_ALL');
});

test('module graph fails closed when source snapshot has any missing or injected path',async()=>{
  const s=await baseline();
  const trimmed={...s};
  delete trimmed['src/offline-app.mjs'];
  assert.throws(()=>validateStaticModuleGraph(trimmed),/missing or unexpected ESM source path/);
  assert.throws(()=>validateStaticModuleGraph({...s,'legacy/injected.mjs':''}),
    /missing or unexpected ESM source path/);
});

test('known runtime graph rejects a static import into offline workbench',async()=>{
  const s=await baseline(),p='src/offline-app.mjs';
  assert.throws(()=>validateStaticModuleGraph(changed(s,p,
    s[p]+"\nimport '../workbench/mock-provider.mjs';\n")),
    /runtime static import declaration count changed|runtime static import signature changed/);
});

test('outside-allowlist relative import or missing extension is denied',async()=>{
  const s=await baseline(),p='tests/module-graph-audit.test.mjs';
  assert.throws(()=>validateStaticModuleGraph(changed(s,p,
    s[p]+"\nimport '../../historical/old-host.mjs';\n")),
    /source import outside allowlist/);
  assert.throws(()=>validateStaticModuleGraph(changed(s,p,
    s[p]+"\nimport '../src/offline-app';\n")),
    /non-literal module filename/);
});

test('third-party packages, network URLs, and made-up node builtins are denied',async()=>{
  const s=await baseline(),p='tests/module-graph-audit.test.mjs';
  for(const specifier of ['left-pad','https://example.invalid/attack.mjs','node:invented']){
    assert.throws(()=>validateStaticModuleGraph(changed(s,p,
      s[p]+"\nimport '"+specifier+"';\n")),
      /unapproved package\/URL import|unknown Node builtin/);
  }
});

test('V8 syntax errors are denied instead of accepted as text-only imports',async()=>{
  const s=await baseline(),p='src/output-gate.mjs';
  assert.throws(()=>validateStaticModuleGraph(changed(s,p,s[p]+'\nconst = ;\n')),
    /V8 syntax parser rejected/);
});

test('dynamic import token in closed runtime fails instead of bypassing static graph',async()=>{
  const s=await baseline(),p='src/offline-app.mjs';
  assert.throws(()=>validateStaticModuleGraph(changed(s,p,
    s[p]+"\nasync function unsafe(){return import('../workbench/mock-provider.mjs');}\n")),
    /dynamic runtime import is prohibited/);
  assert.throws(()=>validateStaticModuleGraph(changed(s,p,
    s[p]+"\nasync function unsafe2(){return import /*comment*/ ('../workbench/mock-provider.mjs');}\n")),
    /dynamic runtime import is prohibited/);
});

test('duplicate approved runtime import cannot hide behind V8 module-edge dedup',async()=>{
  const s=await baseline(),p='src/offline-app.mjs';
  assert.throws(()=>validateStaticModuleGraph(changed(s,p,
    s[p]+"\nimport './output-gate.mjs';\n")),
    /runtime static import declaration count changed/);
});

test('duplicate re-export from an already approved module fails despite V8 edge dedup',async()=>{
  const s=await baseline(),p='src/offline-app.mjs';
  // V8 dependencySpecifiers already contains this path and deduplicates it;
  // the import declaration counter also remains unchanged.
  assert.throws(()=>validateStaticModuleGraph(changed(s,p,
    s[p]+"\nexport { decideOutput } from './output-gate.mjs';\n")),
    /unapproved import\/re-export token/);
});

test('only source code is inspected; reports cannot grant owner or user authority',async()=>{
  const s=await baseline();
  const out=validateStaticModuleGraph(s);
  assert.equal(out.releaseAuthorized,false);
  assert.equal(out.sourceOnly,true);
  assert.equal('ownerApproved' in out,false);
  assert.equal('modelCalled' in out,false);
  assert.equal(Object.isFrozen(out.runtimeImportSignatures),true);
  assert.equal(decideOutput({candidateText:'hello',importGraph:out}).action,'HALT_ALL');
});
