/**
 * ONE owner-ratified policy text, byte-pinned to the exact human-approved bytes.
 * POLICY RATIFICATION IS NOT RELEASE APPROVAL. A matching digest is not
 * authenticated release provenance, independent code signing, or permission
 * to serve real user requests.
 * No Git, archive, fallback, config, environment or network lookup is used.
 */
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PINNED_CONSTITUTION_SHA256 =
  'fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT_ENTRIES = Object.freeze(['CONSTITUTION.md','manifest.json','src'].sort());
const SRC_ENTRIES = Object.freeze(['constitution-lock.mjs','offline-app.mjs','output-gate.mjs'].sort());
const RUNTIME_FILES = Object.freeze([
  'CONSTITUTION.md','src/constitution-lock.mjs',
  'src/offline-app.mjs','src/output-gate.mjs'
].sort());

const digest = value => createHash('sha256').update(value).digest('hex');
const matches = (actual,expected) =>
  JSON.stringify([...actual].sort()) === JSON.stringify(expected);
const deny = reason => Object.freeze({valid:false,approved:false,reason});

/**
 * This function is bound to its own package location, not caller-supplied text
 * or paths. It checks again for each offline turn, not only at first boot.
 * A signed externally pinned production release is STILL required.
 */
export function inspectRuntimeAuthority() {
  try {
    const root = lstatSync(ROOT);
    if (!root.isDirectory() || root.isSymbolicLink()) return deny('RUNTIME_ROOT_INVALID');
    if (!matches(readdirSync(ROOT),ROOT_ENTRIES)) return deny('RUNTIME_FILE_ALLOWLIST_MISMATCH');

    const srcDir = lstatSync(join(ROOT,'src'));
    if (!srcDir.isDirectory() || srcDir.isSymbolicLink()) return deny('RUNTIME_SRC_INVALID');
    if (!matches(readdirSync(join(ROOT,'src')),SRC_ENTRIES)) return deny('RUNTIME_FILE_ALLOWLIST_MISMATCH');

    for (const filename of [...RUNTIME_FILES,'manifest.json']) {
      const stat = lstatSync(join(ROOT,filename));
      if (!stat.isFile() || stat.isSymbolicLink()) return deny('RUNTIME_ENTRY_NOT_ORDINARY');
    }

    const constitution = readFileSync(join(ROOT,'CONSTITUTION.md'));
    if (digest(constitution) !== PINNED_CONSTITUTION_SHA256)
      return deny('CONSTITUTION_DIGEST_MISMATCH');

    const manifest = JSON.parse(readFileSync(join(ROOT,'manifest.json'),'utf8'));
    if (manifest.type !== 'OFFLINE_CANDIDATE_NOT_APPROVED' ||
        !manifest.files || typeof manifest.files !== 'object' ||
        !matches(Object.keys(manifest.files),RUNTIME_FILES))
      return deny('MANIFEST_INVALID');

    for (const filename of RUNTIME_FILES) {
      if (manifest.files[filename] !== digest(readFileSync(join(ROOT,filename))))
        return deny('MANIFEST_DIGEST_MISMATCH');
    }
    return Object.freeze({
      valid:true, approved:false,
      reason:'POLICY_RATIFIED_RELEASE_UNAUTHORIZED',
      policySha256:PINNED_CONSTITUTION_SHA256
    });
  } catch {
    return deny('RUNTIME_MISSING_OR_UNREADABLE');
  }
}
