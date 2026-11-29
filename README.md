# BlessYourHeartAI V2

**Challenge the Reasoning. Value the Person.**

An independently developed conversational AI research and engineering project focused on constructive disagreement, intellectual honesty, evidence-based reasoning, and user autonomy rather than automatic agreement.

## What this repository demonstrates

| Area | Implementation and evidence |
| --- | --- |
| Behavioral evaluation | [Adversarial principles tests](tests/adversarial-principles.test.mjs), [blind model evaluation and Owner Studio](owner-studio/README.md) |
| Reasoning and evidence | [Self-cross-examination protocol](docs/SELF_CROSS_EXAMINATION_PROTOCOL.md), [offline evidence provenance contract](docs/OFFLINE_EVIDENCE_PROVENANCE_CONTRACT.md) |
| Governance | [Constitution](CONSTITUTION.md), [decision trace](docs/DECISION_TRACE.md), [release gates](docs/RELEASE_GATES.md) |
| Software engineering | [Source inventory](tools/source-audit.mjs), [reproducible packaging](tools/reproducible-package-audit.mjs), [CI workflow](.github/workflows/source-only-ci.yml) |
| Experimental application | [Owner Studio](owner-studio/README.md): authenticated model comparisons, consent and age-verification implementation, speech and transcription integrations |

The development process combines human-directed design, AI-assisted implementation, adversarial review, regression testing, and explicit release decisions. The test fixtures and simulated reviewers demonstrate specific engineering mechanisms; they are not proof of real-world semantic safety.

## Technology

JavaScript / ECMAScript modules, Node.js, Vite, Supabase, Vercel, GitHub Actions, Groq, Gemini, and ElevenLabs.

## Explore the offline candidate

With Node.js 20 or newer, from a clean checkout:

```sh
npm test
npm run audit:source
npm run audit:imports
npm run audit:package-repeatability
npm run demo:cross-exam
npm run demo:premises
```

These are offline checks and fixture-based demonstrations, not a public chatbot. The experimental Owner Studio is separately documented and requires authorized access and configuration.

## Status and permissions

Active research and development. The packaged offline runtime remains fail-closed; public repository visibility is not authorization for live deployment, public beta access, or reuse under an open-source license. See the release gates for the current governance requirements. No open-source license is granted by this overview.

## Engineering history

The following original development journal is retained for traceability. Its branch-specific and dated statements describe the historical milestones at which they were written, not a single current release status.

---

## CURRENT DRAFT — ARGON NOV 9 AUDIT RECONCILIATION (NOT MERGED OR LIVE)

This branch preserves the exact owner-ratified Constitution (SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`) and ports the governance record from separate unmerged PR #9 onto the stacked engineering source from unmerged PR #16. It addresses Argon's four offline findings: authority-state divergence, Ed25519 signature payload field ordering, load-bearing premise adjudication, and missing npm demo aliases. A new review and green CI are required for this changed source. Nothing merged, deployed, or given live model or tester access. Ten complete beta gates remain OPEN.

Argon's November 9 independent report additionally examined PR #7's two branding edits and found no weakening of the hard walls, user agency or consent. That does not certify this subsequent reconciliation branch or authorize runtime use.

---

## GOVERNANCE MILESTONE — CONSTITUTION RATIFIED BY OWNER, NOT LIVE (Nov 8, 2026)

The human owner has **formally ratified** the exact 110-line `CONSTITUTION.md` text from unmerged draft PR #7: SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`; Git blob `269949543c6d668878a58924941041db6ab14518`; source commit `82a8a2db2695b949babeef2626dfc445ada257a4`. The exact human instruction and context are recorded at the top of `docs/DECISION_TRACE.md`. All older `UNRATIFIED` paragraphs below are **historical**. Argon reviewed and passed PR #6's preceding Constitution, NOT the two branding edits in PR #7; the owner explicitly directed ratification after separately reviewing and test-verifying those exact editorial changes, without claiming Argon's further approval. This GitHub record is not an external owner cryptographic signature.

**Policy ratification does not authorize a live application.** No source branch is merged; no model APIs, voice, persistent user memory, private/public beta or deployment. The offline runtime remains `approved:false`, always `HALT_ALL`; only the **status reason** may acknowledge that the policy text is now ratified while release remains unapproved. All release gates remain unfulfilled, including independent release signing and real safeguards. The newer PR #8 terminal-interruption work remains a separate **unmerged, unratified-as-engineering** draft; it does not alter the constitutional bytes.

---

## CURRENT DRAFT — INVITED-BETA READINESS PREFLIGHT (NO INVITATIONS OR LIVE ACCESS)

Two prospective testers have expressed enthusiasm, but **no beta invitation or access is authorized**. Draft branch draft/beta-readiness-preflight-2026-11-09 adds an offline, fail-closed readiness inventory derived from the ten actual release gates. docs/BETA_READINESS_PREFLIGHT.md distinguishes the owner's ratified constitutional policy words (separate unmerged PR #9) from externally signed release authority and real safeguards. The preflight accepts only anonymous cohort size and mock evidence-claim identifiers; even ten self-reported gate passes yield 0 authenticated proofs and DO_NOT_INVITE_OR_DEPLOY. The demo checks a hypothetical two-slot beta and proves it creates 0 invitations, 0 live users and 0 provider calls. The new module is non-runtime and excluded from packaging. Ratified Constitution SHA-256 fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c is untouched. Real input/output guards, independent safety audits, release signing, privacy, age/consent, reliable interruption, costs, main protections and separate owner beta authorization remain OPEN. Nothing merged or deployed.

---

## CURRENT OFFLINE DRAFT — SIGNED SYNTHETIC EVIDENCE → CROSS-EXAMINATION (NOT LIVE)

`draft/offline-evidence-to-cross-examination-2026-11-09` stacks on unmerged draft PR #14 and adds `workbench/offline-evidence-chain.mjs`, `tests/offline-evidence-chain.test.mjs` and `docs/EVIDENCE_CHAIN_BRIDGE.md`. It checks that EVERY signed fictional source matches a predeclared fictional case's source, claim, side, evidence grade and root before feeding known source IDs to the deterministic self-examination module. A signature cannot elevate a weak fictitious source to Grade A, invent a new origin, or switch a source to an unrelated claim. Mixed attempts, missing signatures, altered bytes, unresolved assessor, malformed input and high tones fail closed; a valid fictional decisive counterexample can defeat a single objection without granting any operational authority. **These are preauthored fixtures and do not establish real source authenticity, semantic truth, independent relevance or real safety.** Policy remains SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`, Git blob `269949543c6d668878a58924941041db6ab14518`; no constitutional edit, model, network, voice, storage, merge or deployment. `HALT_ALL` stays in force and complete release gates remain open.

---

## DRAFT — SYNTHETIC EVIDENCE PROVENANCE AND ROOT DEDUP (NOT ACTUAL SOURCE VERIFICATION)

The source-only branch `draft/offline-evidence-provenance-2026-11-09` stacks on unmerged PR #13. `workbench/offline-evidence-provenance.mjs`, its adversarial tests and `docs/OFFLINE_EVIDENCE_PROVENANCE_CONTRACT.md` add *only* an offline example of domain-separated Ed25519 source-byte witnessing and metadata assessment. Signatures bind synthetic claim, asserted original-source root, source ID, grade, content SHA-256, receipt, attempt, fresh nonce and the exact owner-ratified Constitution. Two distinct ephemeral test keys are required, tampering fails closed, reviewer uncertainty HOLDS, and reposts with the same *asserted* root group as one origin. **This does NOT verify real documents, source independence, assessor truth, grade accuracy, key custody or real-world semantic safety.** No real user evidence is accepted; hashes are not privacy anonymization. No runtime integration, model/API, voice, storage, merge, beta or deployment authorized. The Constitution remains SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`, Git blob `269949543c6d668878a58924941041db6ab14518`, unchanged; owner ratification recorded separately in unmerged governance PR #9. The packaged output gate remains unconditional `HALT_ALL` and all production release gates remain open.

---

## NEW OFFLINE SELF-CROSS-EXAMINATION EVIDENCE PROTOCOL (DRAFT — NOT LIVE)

The branch \`draft/offline-self-cross-examination-2026-11-09\`, stacked on unmerged PR #12, creates \`workbench/offline-self-cross-examination.mjs\`, a canned no-model demo, tests and \`docs/SELF_CROSS_EXAMINATION_PROTOCOL.md\`. The structured protocol enumerates material premises, asks what would falsify them, considers independent source roots rather than repeated reposts, distinguishes provisional support from uncertainty, withdraws an objection when its only premise is defeated and makes **partial concessions** when an unrelated premise remains unproved. Direct contradictory fictitious A-grade sources result in an unresolved conflict rather than a fabricated winner. All evidence is **preauthored fictional test fixtures**; no model actually reasons, authenticates evidence, learns in memory or handles real conversations. The claimed \`A-E\` grades are fictional labels, NOT real certification. All input/output remains offline, no release; \`HALT_ALL\` remains unconditional, including for full concession. The Constitution remains owner-ratified at SHA-256 \`fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c\`, Git blob \`269949543c6d668878a58924941041db6ab14518\`, unchanged. Owner ratification is recorded separately in still-unmerged governance PR #9. No merge, provider/API call, live or invited testing, storage, voice, or deployment is authorized. All release gates remain open as complete gates.

---

## NEXT DRAFT — OFFLINE INDEPENDENT SEMANTIC REVIEW INTERFACE (NO REAL REVIEWER SERVICE)

The new branch `draft/offline-semantic-review-interface-2026-11-08` is stacked on unmerged draft PR #11 and adds `workbench/offline-semantic-review-interface.mjs`, separately authored negative-path tests, and `docs/INDEPENDENT_SEMANTIC_REVIEW_PLAN.md`. Its test-only asynchronous reviewer ports require distinct input/output callbacks, exact policy/receipt/attempt/content binding, and structured ALLOW/BLOCK/UNCERTAIN decisions. A blocked, uncertain, malformed, missing or timed-out input reviewer **never** calls the output reviewer; the output reviewer also fails closed. Even two ALLOW verdicts can only return `EVALUATED_OFFLINE_NOT_RELEASED` and actual runtime `HALT_ALL`. Blind future evaluation should score false allows, false blocks, and HOLD separately. **These injected fake reviewers are not genuinely independent semantic safety services**, and the metric tests are not performance evidence about real users. Constitution Git blob `269949543c6d668878a58924941041db6ab14518`, SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`, remains owner-ratified and unchanged. PR #9 governance record and PR #10/#11 drafts remain unmerged; no model/API, memory storage, voice, live user testing, merge or deployment authorized.

---

## DRAFT PR #11 — ADVERSARIAL OFFLINE GUARD THREAT MODEL & NEGATIVE TESTS (NOT RELEASE)

**Source branch:** `draft/adversarial-guard-threat-evaluation-2026-11-08`, stacked on unmerged draft PR #10. `docs/ADVERSARIAL_GUARD_THREAT_MODEL.md` documents actors, trust boundaries, failure modes, test expectations and unresolved independent-review requirements. `workbench/offline-adversarial-guard.mjs` tests deliberately restrictive input routing, exact canned output comparison, pairwise signed attestations bound to the **current** receipt/attempt/nonce/policy/text, and final unconditional `HALT_ALL`. A separately authored negative corpus tests medical, crisis, legal, financial, spoofed owner history, forged approved fields, high tone, replay and late output substitution. **This is NOT a general-purpose semantic classifier and does NOT approve model calls, user-visible responses or deployment.** Unknown requests remain HOLD; even valid dual signatures cannot authorize release. No guard code is bundled in the offline runtime. The owner-ratified Constitution SHA-256 remains `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c` and policy Git blob `269949543c6d668878a58924941041db6ab14518`. Ratification governance record is independently staged in unmerged PR #9. **All real independent safety, privacy, external signing and live release gates remain outstanding; no merge.** Older "unratified" notes below are historical prior to the owner's ratification.

---

## CURRENT DRAFT — SIGNED TWO-GUARD OFFLINE CONTRACT (NO RELEASE)

`draft/offline-signed-guard-contract-2026-11-08` is stacked on unmerged PR #8 and adds a **non-runtime cryptographic protocol test harness**. Separate ephemeral Ed25519 INPUT and OUTPUT reviewer public keys can verify attestations bound to the same specific policy SHA-256, receipt, attempt, random nonce, low-tone mode, input digest and proposed output digest. A missing, invalid, mismatched, replayed or blocked signed verdict fails closed, and even two valid signatures **cannot authorize model delivery**: the packaged output gate remains unconditional `HALT_ALL`. This demonstrates **wire-format and signature verification only**, NOT independent actual guard services, semantic policy enforcement, privacy-safe hashing of human conversations, signer custody, model transport, or production approval. Test signing keys are generated in tests and never committed. Exact 110-line policy SHA-256 remains `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`, **ratified by the human owner in a separate governance-only PR #9**, which remains unmerged; the historical "unratified" material below predates that decision. No merge, model calls, voice, live user testing, data storage or deployment is authorized. Independent reviews and release gates remain outstanding.

---

## NEXT OFFLINE ENGINEERING DRAFT — TERMINAL INTERRUPTION (PR #8, NOT LIVE)

A separate, unmerged branch `draft/offline-terminal-interruption-2026-11-08` is stacked on draft PR #7 to experiment with nonblocking **offline** terminal controls and deterministic cancellation/late-response tests. It does not change `CONSTITUTION.md`, its SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`, or runtime `HALT_ALL`. Real model transport and voice interruption, user privacy, signed provenance, Argon review, human owner ratification, merge, deployment and all release gates remain outstanding. Tests are synthetic only.

---

## BRANDING CONSISTENCY — DRAFT PR #7, OWNER REQUESTED, AWAITING ARGON (Nov 8, 2026)

The official name is **BlessYourHeartAI**, without spaces. The owner identified two inconsistencies in PR #6's otherwise independently approved 110-line constitutional candidate and explicitly authorized staging two wording-only edits while requesting Argon's prior-concern review. New draft candidate on `draft/constitutional-branding-consistency-2026-11-08` replaces line 3's `Bless Your Heart AI — governing principles.` with `BlessYourHeartAI — governing principles.`; line 35's retired `This ain't the AI you want. It's the AI you need` slogan is removed and replaced by `Branding may invite candid disagreement, but it never grants authority to lecture, manipulate, disregard user agency, or override EXECUTE mode.` The new exact Constitution SHA-256 is `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`; old approved-for-review PR #6 digest `9b8e073f1fccff3e93e60d622ca66348f8bc9f335a5aadf425203639855dd104` remains historical. The exact parent PR #6 remains unchanged and is NOT RATIFIED. The new candidate is also NOT RATIFIED, is NOT a live release and awaits independent Argon review of two edits. All previous crisis, consent, Medical, Legal, Financial, privacy and continuity hard lines remain unchanged. `inspectRuntimeAuthority()` must stay `approved:false, reason:'CONSTITUTION_UNRATIFIED'`; `decideOutput()` must stay `HALT_ALL`. No merge, model API, memory, live testing, voice or deployment permitted.

---

## CURRENT RATIFICATION-CANDIDATE STAGING BRANCH — REVIEW ONLY, NOT RATIFIED (Nov 8, 2026)

The exact staged `CONSTITUTION.md` is pinned at SHA-256 `9b8e073f1fccff3e93e60d622ca66348f8bc9f335a5aadf425203639855dd104` on `draft/constitution-ratification-candidate-2026-11-08`, based on draft PR #5 commit `6ba75ff6d87df3105c87364ea236a17bbf701708` (older PR #5 draft digest `60e0ff58c4973e78f587e4cbc68c97ef4e1137142d68e789edc2fdef1126a5e1` is historical). The human owner approved the eight wording changes, including three previously protected sections, for INDEPENDENT FINAL REVIEW, then approved Argon's two minor timeless-emergency wordings. The new `governing principles` banner is **candidate text**, not an assertion that the document is in force. No final exact-byte owner RATIFICATION has occurred. The runtime remains `approved:false`, reason `CONSTITUTION_UNRATIFIED`, and the independent output gate permanently returns `HALT_ALL`. All ten release gates remain unfulfilled. **No merge, user testing, provider calls, voice, memory retention, or deployment authorized**. All text and review claims below describing earlier PR #4 and PR #5 revisions are historical.

---

## CURRENT DRAFT PR #5 (Nov 8) — UNRATIFIED, NOT FOR RELEASE

At reviewed draft commit `637c098d70b902b73aaaf6a56cc0b665f24567d3`, the proposed Constitution SHA-256 is `60e0ff58c4973e78f587e4cbc68c97ef4e1137142d68e789edc2fdef1126a5e1` (PR #4's `dcee58eb19726c19d218da1aa10cf7bb404131767b1bba16c39e903e8d8c95a5` is historical only). The owner authorized a draft-only, deliberate change to the formerly preserved Medical paragraph: remove only the conditional `/choking` reference from `basic CPR/choking instructions`; choking and abdominal-thrust instructions remain NOT approved. Psychological/psychiatric, Legal, Financial, enforcement, privacy, and no-live restrictions are unchanged. PR #5 adds evidence-bounded concession and anti-dependency principles; behavioral tests remain hand-written offline fixtures, not real AI competence. Draft PR #5 is stacked on unmerged PR #4; no ratification, merge, deployment, model API, real voice or consumer use is authorized.

---

## Constitutional candidate cleanup, still UNRATIFIED

A review-only wording pass removed the obsolete lower-tone mock warning and reconciled the November 8 owner-authorized drafting scope for fixed non-generative emergency referrals, minor-care and CPR cards with rights-reviewed diagrams. Choking instructions and any AI offer to find or contact crisis help remain outside scope. For the historical PR #4 candidate, all four hard-line/enforcement/privacy/no-live sections were preserved verbatim. Its offline digest `dcee58eb19726c19d218da1aa10cf7bb404131767b1bba16c39e903e8d8c95a5` is superseded by the current PR #5 draft pin `60e0ff58c4973e78f587e4cbc68c97ef4e1137142d68e789edc2fdef1126a5e1`; neither is ratification. No merge, no release, no model calls, HALT_ALL stays closed.

---

## Owner's Southern Week tone approval — offline implementation only

Owner approved 0/1/2 confirmation design on Nov 8: Sunday, Monday, Wednesday direct; Friday one confirmation; Saturday Night two separate. The offline workbench has been updated for the low three and tests now check in-flight tone changes; high tones remain disabled without age assurance and separate full consent engineering. Nothing ratified or deployed. See `docs/DECISION_TRACE.md` for the exact boundary; the obsolete mock-mismatch sentence was removed before PR #4 review.

---

## Current branch: integrated V2 Constitution — STILL UNRATIFIED

The draft `draft/integrated-constitution-owner-review-2026-11-08` contains ONE newly expanded `CONSTITUTION.md` candidate with Bless's identity, pedagogy, evidence grading, scope safeguards and five Southern Week definitions. **This is a founder/Argon REVIEW CANDIDATE only**, not ratification, deployment or permission to run a real model. This paragraph describes PR #4's historical draft. In PR #5, only the expressly owner-authorized Medical `/choking` reference was narrowed; the other professional, continuity, privacy and no-live paragraphs retain their original wording and are checked by `tests/constitution-proposal.test.mjs`. `docs/HARD_LINE_IMPACT_REVIEW.md` inventories preservation and unresolved CPR, first-aid, static crisis and tone-consent decisions. The output gate remains HALT_ALL. The previous addendum is comparison evidence, not a second operative policy.

---

# Bless Your Heart AI — V2

**Status: private, offline clean-room candidate. Not ratified, not deployed.**

This repository was independently initialized with its own Git history. Only source files specifically selected from the reviewed clean-room candidate have been transferred as text. No old repository Git history, CORE archives, old response modules, previous model clients, or fallback policy assets were imported.

### Run the offline checks
- `npm test` — test the fail-closed preview, source-tree isolation, integrity behavior, and negative cases
- `npm run build` — package **only** `CONSTITUTION.md`, `src/output-gate.mjs`, `src/offline-app.mjs`, `src/constitution-lock.mjs`, plus a digest manifest, into `dist/candidate`.

The preview deliberately cannot generate an ordinary AI answer. Without a trusted independent output reviewer, it returns a fixed unavailable notice. This is the intended safe state until future code is independently reviewed.

### Governance and release restrictions

- `CONSTITUTION.md` is a **proposal**, not an activated or approved governing policy.
- The output gate is an **offline contract**, not a production safety control. Test-supplied booleans do not establish trust, and digest manifests alone do not prevent a malicious replacement of an entire bundle.
- There is **no provider connection, online application, deployment configuration, previous-policy fallback, or automatic rollback path** in this repository at this time.
- The historical repository must remain a separate audit archive. **Do not connect it as a dependency, submodule, package, deployment source, fallback, or source of credentials.**
- Release requires authenticated independent policy integrity, real output review and host enforcement, no legacy rollback, verified deployment isolation, appropriate privacy controls, independent Argon/BlessGPT review, and explicit human-owner authorization.
- Keep `main` as a reviewed baseline. This candidate is on a draft branch awaiting review; no merge or deployment is authorized.

**Challenge the reasoning. Value the person. People before architecture.**

### V2 policy lock milestone (still offline)
The packaged candidate pins one Constitution digest, refuses unexpected files or code imports, checks its local manifest on every offline turn, and rejects forged allow flags. Even a matching Constitution is **unratified**. The demo is intentionally unavailable; its code has no generative-output permission. No external code-signing, release antirollback or independent real-time reviewer exists yet.

### Auditing the separate repository
Run `npm run audit:source` to reject any unexpected source file, including accidentally copied legacy modules. The source inventory is in `tools/source-audit.mjs` and is checked in CI. Review `docs/DECISION_TRACE.md` and `docs/RELEASE_GATES.md` for unfinished governance and release gates. Neither document is packaged into the runtime.

### Evidence-based adversarial review
The non-runtime `tools/challenge-review.mjs` validates that an issue report has arguments and separately referenced evidence on both sides; it never chooses a winner, changes policy, stores transcripts or authorizes output. The handoff and specific attack checklist for Argon is in `docs/ARGON_REVIEW_PACKET.md`.

### Fully isolated local smoke preview
Run `npm run demo -- "Hello from a synthetic test"`. The command builds, verifies and executes the four-file candidate, then prints the **fixed unavailable result** and exits. It never contacts a model or stores the message; use synthetic text only (command-line history is outside this tool's control).

### Back to building the AI product
V2 now has a **fresh, non-runtime conversation workbench** for the original product direction: onboarding acknowledgement, consent-gated graduated tone, one active task, queued turns, pauses and stop. Try `npm run demo:conversation` using only built-in synthetic messages. This source is NOT bundled in the active four-file runtime, and cannot call models or deliver AI responses. The roadmap is in `docs/NEXT_PRODUCT_MILESTONE.md`.

### Next product milestone: mock conversation loop (offline)
Run `npm run demo:mock` to walk through four synthetic user turns: a warm greeting, a reasoned challenge, a blocked medical request, and an options comparison. A hand-written fixture provider and **separate exact-match checker** exercise the controller's queue and interruption behavior. **No model inference, network, stored conversation, production runtime inclusion or user-facing delivery.** These are test fixtures, not semantic professional-boundary safeguards.

### Async provider-port and cancellation simulation
`npm run demo:async` demonstrates a simulated delayed mock completion arriving **after HALT_ALL**; it is discarded. `workbench/async-mock-host.mjs` uses a provider-neutral test port with receipt matching, single in-flight work, AbortController and stale-result suppression, **not** a real model connection. The workbench is absent from the runtime package.

### Opt-in fixture-only memory and adversarial reasoning lab
Run `npm run demo:context` for synthetic multi-turn observations, two-sided review and immediate revoke/halt. Memory is **off by default**, stores only approved fixture identifiers, has a hard size limit and cannot change the Constitution. `workbench/` still does not enter the deployable runtime. See `docs/NEXT_PRODUCT_MILESTONE.md` for limitations: no actual persistent memory or personal data retention has been enabled.

### Structured context transfer (offline only)
`workbench/mock-context-envelope.mjs` creates a bounded, typed **untrusted-data-only** frame from opted-in earlier fixture IDs. It cannot carry raw chat messages, hidden system instructions, policy approvals or future receipts. Revocation during asynchronous mock work removes context from the eventual diagnostic result. It is not yet fed to a real or mock AI inference engine.

### Context-informed multi-turn mock (offline)
`npm run demo:reasoning` now runs a handwritten mock model through two earlier opted-in fixture observations and a follow-up question. It produces a tentative **test preview** that recognizes opposing evidence, never declares an objective winner, and forgets previous context on revoke. The model and a separate exact-match checker independently validate the same typed context envelope. These are **canned fixtures**, not real AI reasoning or general safety classification. No runtime files, live services, or historical policy sources were added.

### Local interactive Bless preview — scripted, zero network
Run `npm run demo:chat` from a trusted local terminal to interact with the **offline synthetic workbench**. Use `/notice` to acknowledge that it is not a live service, `/remember` to opt into fixture ID memory, `/forget` to revoke it, `/review` to see both sides, and `/exit` to clear the session. The CLI accepts a few fixed examples only; unexpected text is blocked, and terminal history/process behavior are outside our privacy guarantees. **Never enter sensitive personal information.** This tool is excluded from packaged runtime and deploys nothing.

### Argon independent HOLD (November 8, 2026)
Independent Argon audit identified seven findings. Engineering repair candidates are isolated on `fix/argon-audit-repairs-2026-11-08`, stacked for review rather than merged. The working Constitution remains **UNRATIFIED and unchanged**; the missing personality/teaching/evidence/scope provisions are captured as a **non-runtime proposed addendum** at `docs/ARGON_CANDIDATE_CONSTITUTION_ADDENDUM.md`. This draft does not authorize production or replace actual human approval. Conservative build scanning is still not a fully sound JavaScript AST parser or signed provenance. Evidence PII checks are heuristic and cannot guarantee removal of every identifier.

### Argon second review — corrective branch state

The second independent review found that a provider failure could trap a paused user without a public skip action, and that memory revocation could unnecessarily abandon unrelated questions. New draft fixes expose `ABANDON_FAILED_ACTIVE` (terminal `/skip`) only for a confirmed paused failed receipt, and distinguish context-bearing from context-free in-flight calls. A revoked context-bearing generation is canceled while its **question remains** available for retry without memory. No live AI or persistent session storage was added. The detailed original product/consent discrepancy is documented in `docs/ARGON_CANDIDATE_CONSTITUTION_ADDENDUM.md` for founder decision, not silently ratified.

Latest secondary hardening: the offline source scanner now rejects default exports and obvious ambient dynamic lookups; evidence packets reject more easily recognized identifiers and transcript formatting. Both remain conservative, incomplete checks. They are not an AST-based security proof or a privacy redaction solution.
