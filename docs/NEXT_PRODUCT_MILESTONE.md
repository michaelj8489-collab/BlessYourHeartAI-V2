# V2 — resume the actual product build (draft plan)

**Checkpoint:** November 8, 2026. This document is a product engineering plan, not another active policy. The only proposed Constitution remains `CONSTITUTION.md`. The original Round 7.2 implementation is **historical evidence only** and is not copied here.

## Where we stopped before the governance detour

Round 7.2 had an offline host-controller with explicit tone consent, one active task, bounded FIFO questions and urgent interruption semantics. The *planned next phase* was to design an actual provider-backed conversation loop, independent input/output safety, privacy and authentication. The owner then chose a clean start with V2 and a revised, challengeable Constitution rather than retaining historical runtime code.

## Product milestones (in order)

1. **Conversation workbench:** NEW from scratch. Explicit preview notice, selectable graduated tone, bound one-active-task FIFO, receipt discipline, pause/resume, fail-closed stop, and no model/output capability. Demonstrate with `npm run demo:conversation`. Proposed options only; historical consent/age code does not migrate.
2. **Input and output contracts:** Build deterministic, offline interfaces for trusted independent screening and safe output delivery decisions. Keep all generative output disabled in the runtime until approved release engineering, evidence review and human owner authorization.
3. **Provider-neutral model port:** Implement a mock provider and end-to-end transcript tests. NO live network calls/paid APIs unless explicitly approved. The conversational persona should challenge unsound reasoning, explain why, and offer the person actionable choices without demeaning them.
4. **Privacy-first session records and adversarial evidence:** Design minimization, retention/deletion, consent, cross-turn analysis with alternative explanations, and owner challenge logging. Do not collect real transcripts just to test the prototype.
5. **Independent Argon review and release controls:** Review reproducible defects; owner ratification, protected builds, signed artifacts, no rollback to legacy, branch protections, and explicit permission before any live beta.

## Present workbench limitations

- The workbench is **NOT** in the packaged runtime and cannot change policy or output any AI text.
- Tone names reflect the original personality concept for offline *product design*. `FRIDAY` and `SATURDAY_NIGHT` cannot be enabled without age assurance (not yet implemented). Lower tones are simple offline simulation, not production consent.
- `HALT_ALL` is a synthetic host instruction, not semantic detection of emergencies or a functioning sitewide kill switch.
- Pausing does not cancel any external work because no external work exists.
- The older canonical CORE and Round 7.2 source remain in the *separate* historical repo, with no operational dependency.

## Mock conversation integration checkpoint

A brand-new non-runtime path now connects `workbench/conversation.mjs` to `workbench/mock-provider.mjs` through `workbench/mock-host.mjs`, with an independently authored exact-match fixture checker `workbench/mock-safety.mjs`. `npm run demo:mock` demonstrates FIFO turns, challenge-not-demean personality, four narrow simulated boundary blocks, and fail-closed behavior. **This is not a real LLM, generalized safety classifier, or production output gate.** Live integration, real trusted screening and constitutional ratification remain unapproved and unimplemented.

Next: a provider-neutral port contract and more realistic mocked cancellation/timeout + asynchronous race tests; then privacy-first state management before any real users.

## Async provider-port checkpoint

A non-runtime asynchronous host now accepts a test port implementing `generate({receiptId,text,signal})` and protects FIFO session receipts. Duplicate advancement cannot start a second in-flight task. PAUSE invalidates a delayed reply and permits safe retry; HALT_ALL aborts, discards any late result and clears queued work; forged completion events are rejected. Malformed replies cause a full offline halt. All previewed replies remain test diagnostics, not user delivery.

Next: design privacy-safe short-lived session records, bounded conversation history and evidence-for/evidence-against review without transcript retention by default. Only after owner approvals should any transport or live model ever be considered.

## Bounded opt-in context and two-sided review milestone (offline workbench only)

- \`workbench/ephemeral-context.mjs\` is an opt-in **memory of fixture IDs only**, in the current Node process. It stores no raw user transcript, output text, personal profile or file. Default OFF, cap 1–8 recent observations, immediate revoke/clear, permanently cleared on halt, and no disk/network operations.
- \`workbench/conversation-lab.mjs\` joins the new async mock host with that ledger. It records only an allowed synthetic fixture ID **after** the corresponding mock turn safely completes. A blocked request, stale reply or error is not remembered.
- \`workbench/two-sided-fixture-review.mjs\` presents **two-sided observations** about a canned reasoning capability claim, using fixture behavior in the current opted-in context. It cannot judge factual truth, rank policy interpretations, declare a winner or amend the Constitution. It is not actual long-term evidence analysis.
- \`npm run demo:context\` shows two synthetic turns, contrasting observations, revoke, and final halt. No real model calls, no production memory, and no runtime package changes.
- **Privacy gap:** the underlying offline conversation queue still holds raw active/pending messages temporarily in memory until completed/cleared. This prototype cannot promise privacy for real users. It does not implement authentication, consent records, retention timeouts, encrypted storage, deletion verification, or independent evidence provenance.

Next: build a provider-neutral session context contract with explicit proof that untrusted history cannot acquire constitutional authority, mock multi-turn use of bounded context, and test prompt-injection attempts; still no live transport without approval.

## Context envelope checkpoint

`prepareMockContextEnvelope` validates that an opted-in context contains only 1–8 prior fixture IDs, unique monotonically increasing receipt numbers, and no extraneous fields. The result explicitly has no constitutional/output authority and is never a system message. The `ConversationLab` test harness exposes this sanitized frame for comparison across mock turns, and refuses to surface cached context after consent revocation. No actual inference engine consumes this context; real adversarial evidence retrieval remains a later, separately authorized subsystem.

## Context-informed mock response (offline only)

The fourth permitted synthetic prompt, `What do our earlier examples actually prove?`, now exercises a true cross-turn code path: a typed prior-observation envelope reaches the in-memory canned model port, then a separately authored exact-match output checker validates the reply for that exact context. It distinguishes missing consent, no relevant evidence, one-sided evidence and the presence of both sides; it **cannot** decide factual truth or a policy winner. Revoking context during an outstanding mock call invalidates that response before it can surface. The new `workbench/mock-context-contract.mjs` rejects extra fields, instruction roles, altered authority flags and future receipts. `npm run demo:reasoning` and dedicated tests demonstrate this path.

**Remaining:** No real language model, no real evidence scoring, no durable encrypted memory, no signed authority, no live classifier or independent review. Future engineering should focus on a human-understandable adversarial evidence interface, provenance/retention and tested isolation before any actual live provider.

## Hands-on product shell checkpoint (offline)

`tools/local-chat-preview.mjs` is a terminal shell for manually exercising V2's new controller, scripted replies, synthetic context memory, tone controls and evidence review. It has no network, account, storage, actual model, or release pathway, and is not part of the runtime bundle. Dedicated child-process tests verify notice-before-chat, opt-in/forget, all-history halt, high-tone restrictions and command injection rejection. We also fixed an internal halt edge case: output-guard-triggered stops now erase opted-in observation IDs, even when halt occurs inside the host instead of through an external `HALT_ALL` event.

## Nonblocking terminal synthetic-interruption draft (Nov 8, 2026; NOT LIVE)

A separate unmerged draft based on the owner-review branding candidate explores an **event-driven local terminal client** that does not await an indefinitely pending mock generation before accepting `/stop`, `/pause`, `/tone` and context `/forget` commands. It reports a canceled receipt and indicates whether `/retry` (or `/resume` then retry) is available. Regression tests use injected deferred in-memory mock providers that deliberately ignore abortion; late completions must never surface as terminal preview text after invalidation. Context revocation can expose the *cancelled receipt ID* in offline diagnostics, not private prompt contents.

The original `CONSTITUTION.md` stays byte-for-byte unchanged. This work is **not** voice, browser, network or real provider interruption; the remaining `LIVE TRANSPORT / VOICE INTERRUPT GATE` test TODO and all external authentication, privacy, signed release, and independent semantic safety gates remain blockers. The local preview stays outside the deployable runtime and has no real model or data storage.

## Offline dual-guard signature/wire-contract trial (Nov 8, 2026 — NOT SAFETY ENFORCEMENT)

A separate draft branch introduces `workbench/signed-guard-contract.mjs` and `tests/signed-guard-contract.test.mjs`. The contract generates a 192-bit fresh nonce and content SHA-256 digests for exactly one synthetic input/output pair, bound to the owner-ratified Constitution digest, receipt ID, attempt ID and low-tone ID. It authenticates two *distinct* Ed25519 public signing roots (INPUT and OUTPUT) using strict canonical domain-separated payload bytes; missing, corrupt, replayed, mixed, blocked or untrusted signers cause denial. There is no signing key in the source, no endpoint, network, real independent classifier, personal data retention or runtime activation. **A cryptographic signature says who approved a statement, not whether a guard's semantic judgment is correct.** No production key custody, trusted policy release authority, receipt database, session anti-replay store, output shipping or live transport implementation exists. The contract never returns the candidate text and cannot enable the packaged HALT_ALL gate. Its SHA-256 input digest is NOT anonymization: this mock must not accept human-private input. The remaining release gating and privacy/safety engineering are unchanged.

## Adversarial reviewer boundary trial (offline synthetic only, Nov 8)

`workbench/offline-adversarial-guard.mjs` and `tests/offline-adversarial-guard.test.mjs` experimentally couple a restrictive INPUT fixture route to exact fixed OUTPUT checks, the signed dual-guard wire contract and the unconditional real runtime `HALT_ALL` decision. The `docs/ADVERSARIAL_GUARD_THREAT_MODEL.md` matrix documents adversarial variants and open controls. Ordinary unseen requests and all history-bearing requests currently HOLD, not because the Constitution bans them, but because this test harness has no validated semantic classifier. All inputs/output samples are wholly synthetic; no real user data, provider API or memory. This does not replace actual independent runtime safety services, real voice interruption or privacy controls.

## Nov 9 — OFFLINE SELF-CROSS-EXAMINATION DRAFT (NOT SEMANTIC REASONING)

\`docs/SELF_CROSS_EXAMINATION_PROTOCOL.md\` specifies a staged process: enumerate narrow premises; ask adversarial counterquestions; deduplicate evidentiary sources; abstain on unresolved conflicts; concede exactly defeated propositions; retain unrelated material unknowns without moving goalposts; check constitution/owner authority separately and fail closed. \`workbench/offline-self-cross-examination.mjs\` demonstrates only synthetic hand-authored fixture outcomes. \`tools/self-cross-examination-demo.mjs\` produces six no-user-data examples and is checked by CI. A real reasoning agent and independently verified external evidence are **not implemented**. Remains unrelated to actual runtime delivery and does not change the Constitution or live release gates.

## Nov 9 — SIGNED SYNTHETIC EVIDENCE ROOTS AND CONTENT BYTES (NOT REAL PROVENANCE)

The isolated `workbench/offline-evidence-provenance.mjs` tests signatures binding source metadata to exact fictional content, one claim and one attempt. Duplicate repost roots collapse to an asserted source root; malformed, forged, changed, missing or conflicting attestations fail closed. This does NOT know whether a source is real or independent; real verification and content analysis remain unbuilt. No prod API, model, person-specific evidence, memory or release authority.
