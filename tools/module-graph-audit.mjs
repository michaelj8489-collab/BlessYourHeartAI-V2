/**
 * G02 partial evidence: parse every allowlisted ESM file without executing it,
 * and verify its static imports resolve only to explicit V2 source files or
 * Node builtins. The four-file offline runtime has an exact import signature.
 *
 * This is NOT an audited full AST/dependency proof, a sandbox, a signed build,
 * a live runtime guard, or authorization to turn on a model. Dynamic imports
 * elsewhere in offline tooling are not statically resolved by V8's module list.
 * Requires Node --experimental-vm-modules; absence MUST fail closed.
 */
import {isBuiltin} from 'node:module';
import {SourceTextModule} from 'node:vm';
import {lstat,readFile} from 'node:fs/promises';
import {posix,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SOURCE_ALLOWLIST,auditSourceTree} from './source-audit.mjs';
import {validateRuntimeSourceGraph} from './package.mjs';

const ROOT=resolve(fileURLToPath(new URL('../',import.meta.url)));
export const MODULE_PATHS=Object.freeze(SOURCE_ALLOWLIST.filter(x=>x.endsWith('.mjs')).sort());
export const EXPECTED_RUNTIME_IMPORTS=Object.freeze({
  'src/output-gate.mjs':Object.freeze([]),
  'src/offline-app.mjs':Object.freeze([
    './constitution-lock.mjs','./output-gate.mjs'
  ]),
  'src/constitution-lock.mjs':Object.freeze([
    'node:crypto','node:fs','node:path','node:url'
  ])
});
const same=(actual,expected)=>JSON.stringify([...actual].sort())===
  JSON.stringify([...expected].sort());
const failure=message=>{throw new Error('G02 module-graph audit: '+message);};

/**
 * Accepts a complete, file-keyed snapshot. V8's parser provides true ESM
 * static dependency specifiers, including export-from. It does NOT expose
 * the full JavaScript AST or the potential targets of dynamic import().
 */
export function validateStaticModuleGraph(sources){
  if(typeof SourceTextModule!=='function')
    failure('V8 module parser unavailable; pass --experimental-vm-modules');
  if(sources===null||typeof sources!=='object'||Array.isArray(sources)||
     Object.getPrototypeOf(sources)!==Object.prototype||
     !same(Object.keys(sources),MODULE_PATHS))
    failure('missing or unexpected ESM source path');

  const allow=new Set(SOURCE_ALLOWLIST);
  const runtimeGraph={};
  let edges=0;
  for(const filename of MODULE_PATHS){
    const source=sources[filename];
    if(typeof source!=='string')failure('non-text module: '+filename);
    let specifiers;
    try{
      specifiers=new SourceTextModule(source,{identifier:filename}).dependencySpecifiers;
    }catch(e){
      failure('V8 syntax parser rejected '+filename+': '+String(e.message||e));
    }
    // The closed runtime must not introduce a dynamic import expression.
    // This is conservative lexical screening, NOT a complete AST analysis;
    // the existing package scanner independently rejects additional tokens.
    if(Object.hasOwn(EXPECTED_RUNTIME_IMPORTS,filename)&&
       /\bimport\s*(?:\/\*[\s\S]*?\*\/\s*)*\(/.test(source))
      failure('dynamic runtime import is prohibited: '+filename);

    for(const specifier of specifiers){
      if(typeof specifier!=='string')failure('invalid import specifier');
      if(specifier.startsWith('node:')){
        if(!isBuiltin(specifier))
          failure('unknown Node builtin '+specifier+' in '+filename);
      }else if(/^\.\.?\//.test(specifier)){
        if(!specifier.endsWith('.mjs')||specifier.includes('?')||specifier.includes('#'))
          failure('non-literal module filename '+specifier+' in '+filename);
        const target=posix.normalize(posix.join(posix.dirname(filename),specifier));
        if(!allow.has(target)||!target.endsWith('.mjs'))
          failure('source import outside allowlist '+specifier+' in '+filename);
      }else{
        failure('unapproved package/URL import '+specifier+' in '+filename);
      }
      edges++;
    }
    if(Object.hasOwn(EXPECTED_RUNTIME_IMPORTS,filename)){
      // V8 exposes DISTINCT dependency specifiers, not every declaration.
      // A conservative count of source-level static import declarations
      // therefore catches repeated already-approved imports. The actual
      // runtime package scanner independently checks exact declarations.
      const declarationCount=(source.match(/^\s*import(?=\s)(?!\s*\()/gm)||[]).length;
      if(declarationCount!==EXPECTED_RUNTIME_IMPORTS[filename].length)
        failure('runtime static import declaration count changed: '+filename);
      if(!same(specifiers,EXPECTED_RUNTIME_IMPORTS[filename]))
        failure('runtime static import signature changed: '+filename);
      runtimeGraph[filename]=Object.freeze([...specifiers].sort());
    }
  }
  // V8 deduplicates a static re-export pointing at an already-imported
  // specifier. Cross-check all three closed runtime files against the
  // existing package scanner, which rejects any unapproved export-from
  // tokens. This scanner is heuristic, not a complete AST security proof.
  validateRuntimeSourceGraph({
    gate:sources['src/output-gate.mjs'],
    app:sources['src/offline-app.mjs'],
    authority:sources['src/constitution-lock.mjs']
  });
  return Object.freeze({
    valid:true,inspectedEsmFiles:MODULE_PATHS.length,staticImportEdges:edges,
    runtimeImportSignatures:Object.freeze(runtimeGraph),
    method:'V8_PARSER_STATIC_ESM_IMPORTS_NOT_COMPLETE_AST_OR_DYNAMIC_GRAPH',
    sourceOnly:true,externallyTrusted:false,releaseAuthorized:false
  });
}

/** Reads only the source allowlist from an isolated V2 checkout. */
export async function auditStaticModuleGraph({root=ROOT}={}){
  const sourceAudit=await auditSourceTree({root});
  if(!sourceAudit.valid)
    failure('source allowlist failed: '+JSON.stringify(sourceAudit));
  const sources={};
  for(const filename of MODULE_PATHS){
    const fullPath=join(resolve(root),filename);
    const stat=await lstat(fullPath);
    if(!stat.isFile()||stat.isSymbolicLink())
      failure('nonregular or symlinked source: '+filename);
    sources[filename]=await readFile(fullPath,'utf8');
  }
  return validateStaticModuleGraph(sources);
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const report=await auditStaticModuleGraph();
    console.log('G02 partial static-import audit PASS: '+report.inspectedEsmFiles+
      ' ESM files, '+report.staticImportEdges+' parser-checked edges; NO RELEASE AUTHORITY');
  }catch(error){
    console.error(String(error.message||error));
    process.exitCode=1;
  }
}
