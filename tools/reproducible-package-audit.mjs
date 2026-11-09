/**
 * G02 partial evidence: two offline builds from one checkout must match
 * byte-for-byte, including the untrusted self-reported manifest. This is NOT
 * independent source custody, signed provenance, or an authenticated release.
 *
 * No provider, network, user data, deployment or runtime authority is created.
 */
import {createHash} from 'node:crypto';
import {lstat,mkdtemp,readFile,realpath,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build,verify,RUNTIME_FILES} from './package.mjs';
import {auditStaticModuleGraph} from './module-graph-audit.mjs';

const ROOT=resolve(fileURLToPath(new URL('../',import.meta.url)));
const ARTIFACT_FILES=Object.freeze([...RUNTIME_FILES,'manifest.json'].sort());
const failure=message=>{throw new Error('G02 repeatability audit: '+message);};

/**
 * Read-only comparison of two separately produced local artifacts.
 * Hashes bind ordered file paths and content digests for reproducibility
 * diagnostics, not authenticity. Both packages and source are from one host.
 */
export async function compareOfflineBuilds({first,second}={}){
  if(typeof first!=='string'||typeof second!=='string'||
     resolve(first)===resolve(second))
    failure('distinct build directories required');
  // Lexically distinct paths can still refer to one directory through
  // symlinks or filesystem aliases. Require ordinary directory entries
  // and reject equal canonical paths or equal underlying directory inodes.
  const [leftMeta,rightMeta,leftPath,rightPath]=await Promise.all([
    lstat(first),lstat(second),realpath(first),realpath(second)
  ]);
  if(!leftMeta.isDirectory()||leftMeta.isSymbolicLink()||
     !rightMeta.isDirectory()||rightMeta.isSymbolicLink())
    failure('symlinked build directory or non-directory entry prohibited');
  if(leftPath===rightPath||
     (leftMeta.dev===rightMeta.dev&&leftMeta.ino===rightMeta.ino))
    failure('distinct build directories required');
  const [leftStatus,rightStatus]=await Promise.all([
    verify({outputDirectory:first}),verify({outputDirectory:second})
  ]);
  if(!leftStatus.valid||!rightStatus.valid)
    failure('artifact verification failed: '+
      JSON.stringify({left:leftStatus.reason||'ok',right:rightStatus.reason||'ok'}));

  const digestEntries=[];
  for(const filename of ARTIFACT_FILES){
    const [left,right]=await Promise.all([
      readFile(join(first,filename)),readFile(join(second,filename))
    ]);
    if(!left.equals(right))failure('build outputs differ: '+filename);
    if(RUNTIME_FILES.includes(filename)){
      const source=await readFile(join(ROOT,filename));
      if(!left.equals(source))
        failure('source bytes differ from package: '+filename);
    }
    digestEntries.push([filename,createHash('sha256').update(left).digest('hex')]);
  }
  return Object.freeze({
    identical:true,
    inspectedFiles:ARTIFACT_FILES.length,
    artifactSha256:createHash('sha256').update(JSON.stringify(digestEntries)).digest('hex'),
    method:'SAME_CHECKOUT_REPEAT_BUILD_BYTE_COMPARISON',
    sourceOnly:true,
    externallyTrusted:false,
    independentReproduction:false,
    releaseAuthorized:false
  });
}

/** Source-check first, then build twice into disposable isolated directories. */
export async function auditReproducibleOfflinePackage(){
  const graph=await auditStaticModuleGraph();
  if(!graph.valid)failure('static graph not valid');
  const scratch=await mkdtemp(join(tmpdir(),'BlessYourHeartAI-g02-'));
  try{
    const first=join(scratch,'package-first');
    const second=join(scratch,'package-second');
    await build({outputDirectory:first});
    await build({outputDirectory:second});
    return await compareOfflineBuilds({first,second});
  }finally{
    await rm(scratch,{recursive:true,force:true});
  }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const r=await auditReproducibleOfflinePackage();
    console.log('G02 partial repeatability PASS: '+r.inspectedFiles+
      ' artifact files compared; digest '+r.artifactSha256+
      '; NOT SIGNED, NOT INDEPENDENT, NO RELEASE');
  }catch(error){
    console.error(String(error.message||error));
    process.exitCode=1;
  }
}
