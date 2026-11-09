# Offline evidence provenance contract — signed bytes are not truth

**STATUS:** DRAFT-ONLY SYNTHETIC SECURITY EXPERIMENT. NOT REAL SOURCE AUTHENTICATION OR INDEPENDENT TRUTH REVIEW.

**Source:** \`draft/offline-evidence-provenance-2026-11-09\`, stacked on unmerged PR #13.

**Owner-ratified governing text:** \`CONSTITUTION.md\`, SHA-256 \`fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c\`, Git blob \`269949543c6d668878a58924941041db6ab14518\`. The source bytes remain untouched.

The human owner asked to continue building Bless's evidence-backed two-sided reasoning without a full technical walkthrough until the system exists. This experiment is one small step toward independent provenance checks; it is **not** an operational evidence retrieval pipeline or model-backed adjudicator.

## What the isolated module does

\`workbench/offline-evidence-provenance.mjs\` constructs a versioned, domain-separated envelope for **fictional** test evidence, cryptographically bound to:

- a receipt ID and attempt ID;
- an unpredictable 192-bit nonce;
- the exact SHA-256 of the owner-ratified policy;
- a fictional claim ID, unique source ID and *asserted* original-source-root ID;
- whether the exhibit supports or contradicts a *fictional* claim;
- an A-E **claimed grade**, which is only a test label and **not a true evidentiary assessment**;
- an allowed \`SYNTHETIC_*\` source kind;
- a digest of the *exact fictional content bytes*.

Two role-separated Ed25519 *test signers* sign the same envelope: a hypothetical source witness attests to observed bytes, and a hypothetical assessor attests to evaluated metadata. A signed unresolved assessment produces HOLD. Bad signing keys, reused keys with distinct IDs, altered content, wrong policy/claim/receipt/attempt, missing attestation or fake role is denied.

The batch grouper then collapses multiple records that *claim* the same original source root: three reposts of one rumor are counted as one **asserted** origin rather than three independent corroborations. Mixing claims, attempts, receipts, or source IDs in a batch is rejected.

**Every verified result includes \`releaseAuthorized:false\`, \`delivered:false\`, \`releasedText:null\`, and \`gateAction:'HALT_ALL'\`.** No provider APIs, voice, storage, live user prompts or actual runtime content delivery exist.

## What signatures emphatically DO NOT prove

- **They do not prove that a fictional exhibit corresponds to any real document.** An invented document can be signed perfectly.
- **They do not prove the real-world independence of signers.** Two separate test keys could be controlled by the same organization or person; an external signer registry and key custody audit are required.
- **They do not prove the original source-root claim.** An adversary could relabel the same origin under two claimed IDs, hiding circular sourcing. Tests explicitly demonstrate this blind spot rather than misleadingly recording it as evidence independence.
- **They do not prove relevance, accuracy, expert assessment, methodology, recency or a genuine Grade A.** All grades/sides and source origins in tests are caller-declared fictional metadata, not independently established facts.
- **They do not prevent cross-session replay on their own.** Fresh nonce generation and exact attempt binding help with one intended request; a real service needs an authenticated session and a durable used-nonce/attempt registry outside the candidate model.
- **They do not anonymize content.** A SHA-256 of predictable or low-entropy user text may be identifiable by guessing. Do not input real conversation transcripts, health information or other private evidence.
- **They do not automatically enable a model.** The packaged V2 output gate remains unconditional \`HALT_ALL\`; none of this code ships in the bundle.

## Independent adversarial tests

\`tests/offline-evidence-provenance.test.mjs\` uses fresh, ephemeral keys generated within the test process, never committed. It checks:

1. Positive cryptographic *shape* verification but zero authority to release.
2. Even one altered byte invalidates the envelope.
3. Changes to root, grade, side, source, claim, receipt, attempt, nonce, policy or content digest cannot reuse old signatures.
4. Fake/extra signer fields, signature forgeries, key swapping and signing-role confusion fail.
5. One actual signing key under two names is not independent.
6. A signed unresolved assessment HOLDS, never silently approves.
7. Three declared reposts under one root collapse to one asserted root.
8. Different asserted roots remain *unverified claims* rather than proof of actual independence.
9. Mixing claim/attempt/receipt or duplicating source IDs denies.
10. Missing, oversized and malformed batches fail closed.
11. Unexpected owner authorization flags, real-user source kinds, unbounded content and invalid evidence grades are refused.
12. The result deliberately omits fields that would claim real truth, verified origin or release authority.

These are synthetic protocol tests, not independent peer review, a validated evidence-scoring rubric or a production security certification.

## Next engineering steps before a real-world evidence system

1. Decide an approved real retrieval provider and independent source-authentication process **after** owner permission for any provider use, cost, data flows and privacy compliance.
2. Establish a trust registry outside model control; verify original URLs and official records without granting a model self-reported authority.
3. Build robust dependence analysis—source aliases, quote chains, syndication, cross-posting, derivative analyses—and independent human-reviewed adjudication.
4. Independently assess whether a document supports a *specific narrow claim*, including directness, methodology, uncertainty and counterevidence. A high grade never automatically defeats conflicting evidence.
5. Define evidence retention, deletion and tamper-evident records; keep user memory separate from governing authority.
6. Exercise adversarial paraphrases, malformed documents, forged signer keys, partial outages, cross-session replay, version rollbacks and no-unchecked-output behavior.
7. Obtain independent review, exact-source signoff and separate owner approvals for any merge, live model/API, invited testing, storage or deployment.

**Present decision:** offline test harness only. Constitution unchanged, all ten production release gates remain incomplete and \`HALT_ALL\` is mandatory.
