# Signed synthetic evidence → self-cross-examination bridge

**Status:** isolated source-only offline prototype. NOT verified real evidence, independent semantic assessment, or a model.
**Branch:** \`draft/offline-evidence-to-cross-examination-2026-11-09\`, stacked on unmerged PR #14.
**Owner-ratified Constitution:** SHA-256 \`fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c\`, Git blob \`269949543c6d668878a58924941041db6ab14518\`. **Unchanged**.
**Runtime:** \`approved:false\`, unconditional \`HALT_ALL\`; zero live model/voice/retention/deployment permission.

## Goal

Keep evidence metadata from laundering fake authority into Bless's self-cross-examination. A valid cryptographic signature alone is NOT an independently verified evidentiary grade, source, truth, relevance, or independence. Require a fixed, separately predeclared **toy registry** to agree with signed fictional evidence before calling the existing synthetic premise reviewer.

## Exact offline sequence

1. Accept only a fully declared, bounded synthetic request: selected fictional case, low-tone setting, bounded symbolic historical flags, and one to twelve fictional signed exhibits.
2. For **every** exhibit, reject missing or extra fields. Enforce the same claim, receipt, attempt and exact pinned Constitution. Refuse duplicate source IDs.
3. Cross-check each signed exhibit's declared *fictional* source ID, source-root ID, FOR/AGAINST side, A-E grade and source kind against the fixed **case-specific synthetic registry**. Reject a perfectly signed A-grade record if this test fixture only declares that source as E-grade; reject a perfectly signed new "independent" source root not present in the registry.
4. Call \`verifyOfflineEvidenceProvenance()\` for exact content bytes and two independent ephemeral **test** public keys. An invalid signature, altered byte, unknown key or unresolved assessor cancels the entire examination. There is no partial fallback or model self-approval.
5. Only after all fictional exhibits pass, call \`runOfflineSelfCrossExamination()\` with the selected **registry IDs**, not user-authored facts. The toy reviewer then withdraws a fully defeated sole-premise objection, partially concedes when an unrelated premise remains open, or abstains on unresolved contradictory and repetitive evidence.
6. Return decision **metadata only**. Never return content, user-visible generated answers, source signing secrets, or runtime authorization. The actual runtime \`decideOutput()\` remains \`HALT_ALL\`.

## Test coverage

The independent test suite \`tests/offline-evidence-chain.test.mjs\` deliberately tests: signed synthetic full and partial concession; weak evidence abstention; three reposts with a single asserted original root; equally strong fictional contradiction; new source roots and forged higher grades signed with legitimate ephemeral test keys; cross-case source substitution; content change and signature forgery; unresolved assessor; duplicate IDs and cross-attempt mixing; fake prior-conversation authority; disabled high tones; malformed input/extra approval flags; and unconditional output refusal.

A critical distinction: **the crosswalk registry itself is fiction manually supplied by developers.** It does not verify a primary document, validate a legal/medical assertion, authenticate an external URL, detect concealed corporate common ownership, establish source independence, or independently grade real evidence. Its matching behavior demonstrates a fail-closed contract, NOT real-world reasoning or a guarantee of safety.

## Still required before any production-connected evidence flow

- Independently authenticated external evidence retrieval, provenance and stable original-source identity, with policy-approved privacy, access and cost controls.
- Independent expert review of relevance to each narrow claim; content authenticity, method/recency, citations and true A-E grades must not be granted by source self-description.
- Adversarial reviews that can challenge *both* the model's initial claim and its selected counterevidence; no cherry-picking or scripted victories.
- Genuine separate input/output semantic safety reviewers and authenticated release keys, rollback protection, consented memory design, and stringent containment/interrupt tests.
- Distinct explicit owner authorizations for merging drafts, live APIs, invited tests, voice and deployment, after all applicable gates.

**Current scope:** nothing merged; no real user data, no API calls, no product activation; all complete release gates remain unsatisfied.
