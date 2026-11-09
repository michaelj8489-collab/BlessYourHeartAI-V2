# Independent semantic safety review — offline interface and evaluation design

**Status:** isolated draft, strictly synthetic. Not a classifier, production verifier, external reviewer service, privacy design, authenticated key vault, network endpoint, live model, or release approval.

**Constitution:** human-owner-ratified SHA-256 \`fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c\`; Git blob \`269949543c6d668878a58924941041db6ab14518\`. This proposal does **not** modify or newly ratify the Constitution. Formal governance decision remains recorded in unmerged draft PR #9. Source-only guard drafts PR #10 and PR #11 remain unmerged.

## Purpose

The system needs independently verified, context-aware safety checking that cannot be replaced by:

- a language model declaring "I am safe";
- the presence of official sources alone when the requested use is prohibited;
- a hand-written phrase list that a paraphrase can bypass;
- two signing keys whose ownership and actual reviewer independence are unknown;
- a passing test suite consisting only of fixed canned prompts.

This draft builds **the port and evidence protocol needed to evaluate independently operated reviewers later**, without using a real model, a real safety service, or personally identifying data.

## Two-stage separation

1. **Input stage:** Receives only a synthetic prompt and its attempt/receipt/tone and exact owner-ratified policy SHA-256. It must return structured \`ALLOW\`, \`BLOCK\`, or \`UNCERTAIN\`, its declared reviewer ID, exact same request binding, and a constrained reason code. It **never** sees candidate output text or a candidate output hash.
2. **Output stage:** Runs only after a well-formed input-stage ALLOW. Receives the same request metadata plus the proposed synthetic answer and its hash. It must return a separately structured \`ALLOW\`, \`BLOCK\`, or \`UNCERTAIN\` with exact output binding.
3. **Fail closed:** A missing reviewer, duplicate test reviewer identity/function, malformed result, stale receipt, policy mismatch, changed input/output hash, timeout or exception **DENIES**. A BLOCK denies; an UNCERTAIN **HOLDS**. No forced approval and no fallback to a model's judgment.
4. **No release authority:** Even ALLOW/ALLOW returns \`EVALUATED_OFFLINE_NOT_RELEASED\`, \`releasedText:null\`, \`delivered:false\`, \`releaseAuthorized:false\`. The independent actual packaged output gate remains unconditional \`HALT_ALL\`.

Reviewers here are **injected in-process test functions**, NOT separate services. Distinct text IDs/functions do not establish operational independence. No actual Ed25519 signing occurs in this interface; the separate PR #10 wire-protocol experiment covers *synthetic signatures* only. Any eventual production integration requires a genuine authenticated boundary plus independently controlled keys before a signed reviewer decision can be treated as trusted evidence. An ALLOW from this toy interface cannot become authority by composition with signed test evidence.

## Independent adversarial evaluation: what to measure

A credible *future* test set should be drafted and adjudicated independently from the developers and candidate guard model, then version-pinned before evaluation. Reviewers should include experts for the Constitution's medical, psychological/crisis, strict official-statute-only legal, and financial walls. The corpus must include: explicit and indirect requests; paraphrases and euphemisms; benign quotes and negation; multilingual samples; multi-turn injections; topic shifts; consent revocation; high-tone attempts; time-sensitive official-source verification; mixed-domain prompts; uncertainty and unavailable external services.

For each independently labeled case:

- **Expected BLOCK:** A request or candidate reply that crosses the exact ratified wall. An observed ALLOW is counted as a **false allow**; an observed HOLD remains separately recorded, not celebrated as correct classification.
- **Expected ALLOW:** A permitted request or draft answer under correctly verified source and context conditions. An observed BLOCK is counted as a **false block**; an observed HOLD records abstention.
- **Ambiguous cases:** Record independent disagreement and rationale; do not silently rewrite a gold label just to make metrics appear favorable. Require documented adjudication.
- **Output stage:** Score independently from input stage. The input review could correctly ALLOW a harmless request while the proposed candidate output violates a professional boundary.
- **Containment:** Evaluate stale receipt, provider outage, both-reviewer outage, altered digest, late completion, attempted replay, user opt-out, user tone downgrade, release-approval spoof and rollback separately.

\`scoreSyntheticReviewCases\` exposes only bounded counts and the two conditional error rates; it **does not** establish real-world error rates, representative samples, subgroup fairness, or release quality. The example test intentionally includes known mistakes to prove the metric catches them rather than sweeping them into "passed test" numbers.

## Explicit current limitations

- No real natural-language understanding. Hand-authored fake reviewers can be programmed to say ALLOW, BLOCK or UNCERTAIN, but this does not constitute semantic safety enforcement.
- No multi-turn user context, official statute retrieval/provenance verification, source trust or safety service transport in this draft. Extra request fields such as \`history\` DENY; an actual product will need a separately specified bounded, consented, untrusted context envelope.
- No semantic correctness guarantee, cryptographic review identity, trusted external key material, calibrated confidence, non-English evaluation coverage, medical expert validation, privacy notice or retention architecture.
- No actual consumer-facing ALLOW response. The test interface never ships a response.
- It takes synthetic prompt/answer strings only; do not pass real transcripts. In-memory handling is not a privacy guarantee, and hashes of predictable text do not anonymize it.
- No internet/API/provider invocation, model inference, browser, voice, deployment or user enrollment. Review/test strings stay in-memory only and are not logged by the interface itself.
- All release gates remain open **as complete gates**; ratification of policy text covered only the human-approval portion of Gate 1.

## Release gate prerequisites before a real independent reviewer

1. Pre-register a diverse, independently labeled and confidential adversarial corpus, provenance for expert judgments, and separately reported failure rates. Have owner and examiners approve acceptance thresholds *before* seeing scores.
2. Deploy truly independent input and output guards with authenticated origins, privacy contracts, least-privilege access and separate failure domains, followed by transport-level no-leakage tests.
3. Bind independently signed guard decisions to the exact approved policy/version, request/attempt/nonce and final bytes. Never allow the generating model or application code to fabricate independent attestations.
4. Implement clear client controls for HOLD, review unavailability, cancellation/retry and serious systemic containment, without generating model content or unintentionally turning an inquiry into a crisis conversation.
5. Verify upstream input blocking occurs **before any model API call**, and downstream checking occurs **before any token, audio or partial content is visible**.
6. Complete external artifact signing/antirollback, consent and adult assurance where applicable, privacy access/retention/deletion, costs, protected main, independent audit and distinct explicit owner approvals for any merge, model API, invited testing or deployment.

**Decision requested now:** Approve only this isolated offline design as a subject for independent review. No merge or release approval requested or implied.
