# G02 — Same-checkout offline package repeatability (DRAFT; NO RELEASE)

**Project:** BlessYourHeartAI (canonical product name).  
**Base:** protected main after owner-approved PR #20, commit `fe0e4fb5da59ccdda47d84a5274f7e6729218278`.  
**Scope:** offline tooling and regression tests only. Constitution and packaged runtime are not edited.

## Narrow claim

`tools/reproducible-package-audit.mjs` first calls the existing allowlisted V8 static module graph audit. It then invokes the existing closed-list offline package builder **twice** in separate temporary directories, verifies both generated manifests and exact four-file runtime contents, compares all five packaged files byte-for-byte, and compares the four packaged source files against the checkout's actual bytes. A diagnostic SHA-256 digest binds sorted artifact filenames to their content digests. Temporary directories are removed in a `finally` block.

The comparison rejects a changed file, a newly added file, a changed manifest byte sequence, and a modified source even if an attacker also recomputes that package's self-reported hash. It also requires two ordinary root directories and rejects lexical, realpath, or matching device/inode aliases; simple symlinked output roots and symlinked parent aliases cannot impersonate separate builds. Regression tests confirm that even a successful diagnostic never grants delivery authority: `HALT_ALL`.

**Independent review follow-up on first draft:** Argon found that lexical path comparisons alone could mistake a symlink alias for a second build, and that the initial forged-manifest regression changed only one package, so it stopped at the inter-package comparison rather than exercising the source-byte guard. The corrected test tampers with **both** packaged runtime files and updates **both** manifests identically, asserts that each individual package passes self-reported verification, and specifically expects `source bytes differ from package: src/offline-app.mjs`. Added alias tests cover direct directory symlinks and symlinked ancestor paths. These repairs are new source changes and require a fresh exact-HEAD independent review.

## Commands and integration

- `npm run audit:package-repeatability`: Node 22's `--experimental-vm-modules` enabled, no npm dependencies, network, provider calls or user inputs; inspect the self-reported five-file diagnostic.
- `npm test`: regression suite includes the five-file comparison and negative cases.
- `.github/workflows/source-only-ci.yml`: runs the repeatability check after the source/import audits, prior to the separate final closed-runtime bundle build.

## Explicit limits

This is **two builds from the SAME checkout, same host, same toolchain, same script and same trust boundary**. It does not meet the independent reproducible production build obligation in G02. A malicious shared source checkout, modified package tool, compromised runner, external source substitution, hermeticity defect, dependency injection via a future build, or compromised deploy artifact may still pass. Self-reported manifest SHA-256s and the new digest are not signatures; they do not authenticate who built the code or authorize its deployment. The current package builder is intentionally closed to four runtime files; real live dependency, submodule, container, asset and environment provenance would require separate externally authenticated controls.

The module parser remains experimental; static dependency inspection is not a full AST/dynamic loader proof. Lexical runtime checks may reject benign source; that limitation remains documented in `docs/G02_MODULE_GRAPH_PROGRESS.md`.

**G02 remains OPEN. G01–G10 all remain OPEN as complete production gates. The ratified Constitution SHA-256 is `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`; the packaged gate remains unconditionally `HALT_ALL`.** No merge, beta, model provider, voice, real user storage, deployment, external signing, or production release is requested or implied by this draft. Require independent Argon review and explicit owner authorization before any merge.
