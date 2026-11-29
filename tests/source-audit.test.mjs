import test from 'node:test';
import assert from 'node:assert/strict';
import { auditSourceTree, compareSourceFiles, SOURCE_ALLOWLIST } from '../tools/source-audit.mjs';

test('every checked-out V2 source file belongs to the explicit independent allowlist', async () => {
  const report=await auditSourceTree();
  assert.equal(report.valid,true,JSON.stringify(report));
  assert.deepEqual(report.extra,[]);
  assert.deepEqual(report.missing,[]);
});

test('older CORE and host modules are not allowed source names', () => {
  const strings=SOURCE_ALLOWLIST.join('\n');
  assert.doesNotMatch(strings,/\bvault\b|core-governance|policy-manifest|turn-gate|groq-dry-run|legacy/);
});

test('any unauthorized legacy module fails source audit', () => {
  const report=compareSourceFiles([...SOURCE_ALLOWLIST,'app/src/legacy-host.mjs']);
  assert.equal(report.valid,false);
  assert.deepEqual(report.extra,['app/src/legacy-host.mjs']);
});

test('removal of current Constitution cannot be silently bypassed', () => {
  const report=compareSourceFiles(SOURCE_ALLOWLIST.filter(x=>x!=='CONSTITUTION.md'));
  assert.equal(report.valid,false);
  assert.deepEqual(report.missing,['CONSTITUTION.md']);
});


test('only the explicit Git ignore metadata is added; environment files remain unauthorized', () => {
  assert.ok(SOURCE_ALLOWLIST.includes('.gitignore'));
  const report=compareSourceFiles([...SOURCE_ALLOWLIST,'.env','owner-studio/.env.local']);
  assert.equal(report.valid,false);
  assert.deepEqual(report.extra,['.env','owner-studio/.env.local']);
});
