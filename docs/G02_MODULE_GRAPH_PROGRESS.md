# G02 — Parser-checked static import closure (OFFLINE DRAFT, NOT RELEASE)

**Checkpoint:** November 9, 2026. The protected `main` branch now contains the owner-authorized 69-file offline V2 baseline, merged via PR #19 at `1922006e9449978858eb8a7fe32b37922fd5fb2f`. Post-merge CI succeeded (269 pass, 0 fail, 1 live-interruption TODO). This new G02 work is an **unmerged draft** and is not part of any deployed application.

## Problem and narrow improvement

The existing `tools/source-audit.mjs` checks an exact filename allowlist and `tools/package.mjs` uses a deliberately conservative *text-based* scan of three runtime modules. Neither is a full syntax-tree import-graph review. G02 also requires independently audited source provenance and production closure.

New `tools/module-graph-audit.mjs` asks Node's V8 ESM **parser** (the experimental `vm.SourceTextModule`, enabled only in offline CI/test commands) to parse **every** allowlisted `.mjs` file without executing it. It checks every **static** import/re-export specifier against:

- the explicit V2 source allowlist, requiring exact `.mjs` relative module targets;
- Node's verified `node:` built-ins; third-party/bare package, URL, unlisted, invalid-extension and made-up builtin imports are rejected;
- the exact expected static-import graph of the three runtime ESM files: `src/output-gate.mjs` has no imports; `src/offline-app.mjs` imports only `./output-gate.mjs` and `./constitution-lock.mjs`; `src/constitution-lock.mjs` imports only `node:crypto`, `node:fs`, `node:path`, `node:url`.
- a conservative check for `import(...)` expressions in packaged runtime ESM, a source-level static import declaration count, and a direct cross-check with the existing closed-runtime package scanner. V8 deduplicates repeated dependency specifiers, so declaration counts reject repeated imports, while the package scanner rejects additional export-from declarations—even when they refer to an already-listed module. Both supplemental text scans are heuristic and do not constitute complete AST verification.

This is a source-integrity alarm; it is not an entire interpreter, trusted signer, service isolation, production dependency scanner, or safety classifier. The module graph is **static**, and V8's exposed module dependency specifier list is **not** a complete inspectable AST. Dynamic imports in non-runtime test/workbench/tooling remain outside that graph. A malicious/misconfigured build or injected runtime may evade a source inspection without independently authenticated build/deployment controls. The Node VM parser interface is experimental; its unavailability causes a hard failure.

## Commands and regression evidence

`npm run audit:source` still verifies the exact file inventory.

`npm run audit:imports` runs the V8-backed static graph inspection with `--experimental-vm-modules`, reads only local files, runs no evaluated module code, uses no external dependency or network, and prints a **partial G02 audit** result.

`npm test` enables the same parser flag solely so its added `tests/module-graph-audit.test.mjs` can exercise malformed syntax, absent/injected source paths, third-party packages, external archive imports, unapproved runtime edges, and dynamic runtime import attempts. It also asserts the non-release `HALT_ALL` invariant.

Independent review of the initial draft exposed a second V8 deduplication blind spot: `export {...} from './already-imported.mjs'` could be ignored by both the deduplicated specifier set and the ordinary import declaration count. The updated audit explicitly invokes the existing package scanner on all three runtime modules; a dedicated adversarial regression now exercises that exact case. This amendment requires a fresh independent review of its final commit.

The source-only CI runs the import audit before tests and closed runtime packaging. No new production package/runtime files are introduced, and `CONSTITUTION.md` and the four-file runtime bundle stay unchanged.

## What remains OPEN

**G02 as a whole remains OPEN.** Before any live release, independent reviewers still need an audited complete AST/dynamic-loader analysis, source and dependency/lockfile controls, an independently reproducible clean production build, all transitive dependency/asset/env inspection, provenance authentication and enforcement on the deployed artifact. This draft cannot close G01 (external release signing), G03 (live independent semantic guards), G04 (anti-rollback), G05 (live containment), G06 (integrated independent audit), G07 (separate live-use owner approval), G08 (privacy/consent), G09 (cost controls) or G10 (complete protected operational change governance), either.

**All ten whole production release gates remain OPEN. No provider, user data, voice, activation, beta invitation, deployment, merge authorization or Constitution amendment is implied.** The exact ratified Constitution SHA-256 remains `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`. The actual `src/output-gate.mjs` stays unconditionally `HALT_ALL`.
