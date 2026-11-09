/**
 * Closed-allowlist build for the source-isolated offline candidate.
 * Archives, Git metadata, historical CORE files, tests and build tooling
 * are NEVER copied into the runtime artifact.
 */
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, dirname, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

export const RUNTIME_FILES = Object.freeze([
  'CONSTITUTION.md',
  'src/output-gate.mjs',
  'src/offline-app.mjs',
  'src/constitution-lock.mjs'
]);
const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const hex = b => createHash('sha256').update(b).digest('hex');
const inside = (base, path) => {
  const x=relative(base,path);
  return x && x !== '..' && !x.startsWith('../') && !x.startsWith('..\\') && !x.startsWith('/');
};
async function enumerate(directory, prefix='') {
  const files=[];
  for(const item of await readdir(directory,{withFileTypes:true})){
    const name=prefix ? prefix+'/'+item.name : item.name;
    if(item.isSymbolicLink()) throw new Error('Symlink forbidden: '+name);
    if(item.isDirectory()) files.push(...await enumerate(join(directory,item.name),name));
    else if(item.isFile()) files.push(name);
    else throw new Error('Unsupported artifact entry: '+name);
  }
  return files.sort();
}
/**
 * Fail-closed, deliberately conservative scanner for exactly three audited
 * OFFLINE runtime modules. This is not a general JavaScript parser, an AST
 * security proof, a signature or protection against a malicious repo writer.
 * Before live release replace with a pinned audited AST/lockfile build step.
 */
export function validateRuntimeSourceGraph({gate,app,authority}={}) {
  if([gate,app,authority].some(s=>typeof s!=='string'))throw new Error('Missing runtime module source');
  const appAllowed=[
    "import { decideOutput, STATIC_EMERGENCY_REFERRAL } from './output-gate.mjs';",
    "import { inspectRuntimeAuthority } from './constitution-lock.mjs';"
  ];
  const authAllowed=[
    "import { createHash } from 'node:crypto';",
    "import { lstatSync, readFileSync, readdirSync } from 'node:fs';",
    "import { dirname, join, resolve } from 'node:path';",
    "import { fileURLToPath } from 'node:url';"
  ];
  const clean=(source,allowed,where)=>{
    let rest=source;
    for(const line of allowed){
      if(rest.split(line).length!==2)throw new Error(where+': missing or repeated approved import');
      rest=rest.replace(line,'');
    }
    // Scan the entire residual source, not only line starts. This rejects
    // ;import, /*comment*/ import and even import inside comments/strings.
    // False positives are preferable to silently authorizing new code edges.
    if(where==='authority') rest=rest.replaceAll('import.meta.url','');
    // V2 runtime has a known tiny set of named exports only. Strip those
    // exact declaration prefixes, then reject ALL other export forms,
    // including "export default" and re-exports. This is still heuristic.
    rest=rest.replace(/\bexport\s+(?:const|function)\s+(?=[A-Za-z_$][\w$]*)/g,'');
    if(/\b(?:import|export)\b/.test(rest))
      throw new Error(where+': unapproved import/re-export token');
    // Do not allow escaped token spellings or indirect ambient lookups.
    // Strings/comments can cause conservative rejection; no live runtime is
    // authorized. A pinned AST validation pass is a release requirement.
    if(/\\(?:u[0-9a-fA-F]{4}|u\{[0-9a-fA-F]{1,6}\}|x[0-9a-fA-F]{2})/.test(rest) ||
       /\b(?:Reflect|globalThis|global|window|self|WebAssembly|Proxy|require|eval|fetch|Function)\b/.test(rest))
      throw new Error(where+': indirect or escaped execution token');
  };
  clean(gate,[],'gate');
  clean(app,appAllowed,'app');
  clean(authority,authAllowed,'authority');
  return true;
}

export async function build({outputDirectory=join(root,'dist','candidate')}={}){
  const output=resolve(outputDirectory);
  if(!inside(join(root,'dist'),output) && !inside(tmpdir(),output))
    throw new Error('Unsafe build output path');
  const data={};
  for(const name of RUNTIME_FILES){
    const filename=join(root,name);
    const meta=await lstat(filename);
    if(!meta.isFile() || meta.isSymbolicLink()) throw new Error('Unsafe source file');
    data[name]=await readFile(filename);
  }
  // A source tree with unexpected code edges must never be turned into a runtime.
  for(const directory of [root,join(root,'src')]){
    const meta=await lstat(directory);
    if(!meta.isDirectory() || meta.isSymbolicLink())
      throw new Error('Symlinked or invalid source directory');
  }
  const gate=data['src/output-gate.mjs'].toString('utf8');
  const app=data['src/offline-app.mjs'].toString('utf8');
  const authority=data['src/constitution-lock.mjs'].toString('utf8');
  validateRuntimeSourceGraph({gate,app,authority});
  await rm(output,{recursive:true,force:true});
  await mkdir(output,{recursive:true});
  const hashes={};
  for(const name of RUNTIME_FILES){
    await mkdir(dirname(join(output,name)),{recursive:true});
    await writeFile(join(output,name),data[name]);
    hashes[name]=hex(data[name]);
  }
  await writeFile(join(output,'manifest.json'),JSON.stringify({
    type:'OFFLINE_CANDIDATE_NOT_APPROVED', files:hashes
  },null,2)+'\n');
  const verification=await verify({outputDirectory:output});
  if(!verification.valid) throw new Error('Package verification failed: '+verification.reason);
  return {output,files:RUNTIME_FILES.length};
}
export async function verify({outputDirectory=join(root,'dist','candidate')}={}){
  try {
    const output=resolve(outputDirectory);
    if(JSON.stringify(await enumerate(output))!==
       JSON.stringify([...RUNTIME_FILES,'manifest.json'].sort()))
      return {valid:false,reason:'Unexpected or missing files'};
    const manifest=JSON.parse(await readFile(join(output,'manifest.json'),'utf8'));
    if(manifest.type!=='OFFLINE_CANDIDATE_NOT_APPROVED' ||
       JSON.stringify(Object.keys(manifest.files||{}).sort())!==
       JSON.stringify([...RUNTIME_FILES].sort()))
      return {valid:false,reason:'Manifest shape mismatch'};
    for(const name of RUNTIME_FILES){
      if(hex(await readFile(join(output,name)))!==manifest.files[name])
        return {valid:false,reason:'Digest mismatch: '+name};
    }
    return {valid:true};
  } catch(e) {return {valid:false,reason:String(e.message||e)};}
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await build();
  process.stdout.write('Isolated offline bundle verified: '+result.output+'\n');
}
