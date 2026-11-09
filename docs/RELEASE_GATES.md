## 2026-11-08 — POLICY-TEXT RATIFICATION RECORDED; LIVE RELEASE STILL BLOCKED

Human owner **ratified only the exact Constitution policy text** at SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c` (PR #7 reviewed source commit `82a8a2db2695b949babeef2626dfc445ada257a4`). The historical "owner constitutional decision OPEN" line below is superseded by this new decision. **Gate 1 is only partially addressed**: human-owner exact-byte ratification is recorded, but independently verifiable signed artifact identity, externally trusted signing key and deployed anti-rollback authority remain unresolved. Thus **Gate 1 as a whole is NOT satisfied, and no release gate is marked complete**. PR7's two branding lines were reviewed by the owner and offline tests; Argon's last independent verdict applied to prior PR6, not the final PR7 delta. An independent follow-up review is still required for a live release. All separate merge/deployment/model/data/voice permissions are withheld; `HALT_ALL` stays active.

---

# V2 no-legacy release gates (NOT SATISFIED)

**Applies to any future deployment or live model integration.** A failed or unverified gate blocks release. This is a review checklist; it is not an implemented deployment controller.

1. **Policy authority:** Human owner explicitly ratifies the exact Constitution bytes and version. Independently pin a signed artifact identity and externally trusted public key; provide no runtime mechanism that switches to old policy.
2. **Source provenance:** Build only from the separate V2 repository. Validate the exact source allowlist and import graph; no dependencies, submodules, downloads, archive mounts, stale environment configuration, old container images or recovery scripts that bring in historical policy.
3. **Runtime boundaries:** Implement an authenticated non-model input guard and independently enforced output guard. A model may suggest but must never assert its own verification flags. Fail closed when verification is missing or inconsistent.
4. **Rollback prevention:** Pin the approved release digest to the deployment control plane; reject older code/policy revisions even if a platform offers convenient rollback. Archive cannot be a recovery source. Keep runtime credentials inaccessible to old build pipelines.
5. **Actual containment:** Test unexpected files, missing policy, corrupt manifest, forged approval, malicious conversation history, tool failure, semantic boundary bypass and simultaneous systemic defects. Separate per-turn block from verified systemic shutdown.
6. **Independent audit:** BlessGPT and Argon review actual diff/tests and reproducible evidence. Independent examiners must not be asked merely to endorse a prior model's result.
7. **Human authority:** Record explicit owner approval before merge, public or private beta, production release, provider API call, serious restart or changes to protected history. No automated ratification or time-based restart.
8. **Privacy readiness:** Prior signup disclosure, consent, least-privilege evidence access, data minimization, retention schedule and verified deletion procedures. No default storage of sensitive user conversations.
9. **Cost and availability:** Free-tier budgets, no surprise billing, hard stop on overage, service-independent safety and operational rollback plan.
10. **Branch protections:** Protect `main` with required CI and review so direct edits cannot bypass ordinary change control. The repository initially had an unprotected main branch; enabling rules needs an authorized administrative action.

**Present state:** Private offline draft only, 0 active model APIs, 0 deployment workflows. Tests validate structural properties and fixed refusal; they do **not** prove the future service cannot be compromised. Do not describe V2 as live, approved, or production safe.

## Independent Argon review round 2

Offline source-token scanning has been tightened for `export default`, computed ambient objects and obvious escaped tokens, but **it remains a conservative regex scanner, not a JavaScript parser**. Reviewers must not describe it as an import-graph security boundary for arbitrary new source; any live release still requires independently audited syntax-tree and signed build provenance checks. The offline evidence linter rejects additional obvious phone/ID/transcript patterns, but cannot certify de-identification, determine honest opposition, or accept real private transcripts without a separately approved privacy system.

As of Nov 8, the owner has approved Southern Week's 0/1/2 design, educational duty, grading rubric, strict professional walls, and the protected-section wordings **for review and staging only**. An exact-byte human-owner constitutional RATIFICATION decision remains OPEN, as do signed provenance, actual independent input/output guard, incident containment, CLI interruption, privacy/retention, consent and age assurance, cost controls, branch protections and separate explicit merge/release authorization. Production release is blocked independent of the offline tests.
