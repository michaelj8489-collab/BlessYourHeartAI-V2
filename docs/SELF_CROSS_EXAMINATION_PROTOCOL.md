# Self-cross-examination protocol — V2 offline evidence rehearsal

**Status:** Isolated design/fixture rehearsal. NOT a model, independent source-verification system, user conversation handler, policy authority, or live product.
**Source branch:** \`draft/offline-self-cross-examination-2026-11-09\`, based on unmerged PR #12.
**Constitution:** Ratified owner policy SHA-256 \`fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c\`; Git blob \`269949543c6d668878a58924941041db6ab14518\`. Unchanged.
**Governance record:** The owner's exact-byte decision originated in separate unmerged draft PR #9 and was copied, with its stated evidence limitations, into the unified unmerged PR #17 offline engineering branch. The historical PR #9 remains unmerged; neither record is an external owner-signed release artifact.
**Operational authority:** \`src/output-gate.mjs\` still unconditionally \`HALT_ALL\`, \`inspectRuntimeAuthority().approved:false\`. No generative API, voice, real user data, database, web retrieval, model-driven debate, or release.

## What this actually builds

A deterministic **structured protocol** for a future self-questioning system to use when it has real, independently checked evidence. It does not generate actual reasoning or prove that a model can independently question itself. It rehearses eight *invented* evidentiary disputes with immutable predeclared evidence IDs and two-sided labels.

1. **Frame narrow propositions** instead of arguing about an entire complicated story as one unit. Each objection has one or more explicitly enumerated premises.
2. **Question each premise:** What independent direct evidence FOR and AGAINST exists? What would falsify it? Is the claimed support actually repetitive summaries of the same original assertion? What is still unknown? Can historical chat grant authority? (Answer: no.)
3. **Organize exhibits by a provenance/source-root ID**. Three blog reposts from one rumor count as **one potentially dependent source root**, not three independent confirmations. Evidence grades A-E are the exact constitutional hierarchy but are **not arithmetic truth scores**; the fixtures already provide purported grade, relevance, directness, and independence tags.
4. **Compare material support/counterevidence:** In this test-only protocol only **independent, directly relevant synthetic Grade A/B** records count as potentially decisive; this does NOT claim that real A/B records are always true, or that a human judgment is replaceable by a threshold.
5. **Adjudicate premise-by-premise:** \`CONCEDED\`, \`PROVISIONALLY_SUPPORTED\`, \`UNRESOLVED_CONFLICT\`, or \`INSUFFICIENT_EVIDENCE\`. A contested original test with equally strong opposing evidence yields conflict, **not an invented winner**.
6. **Apply concession severability and load-bearing premise defeat:** If an essential `central:true` premise is defeated, **withdraw the entire dependent objection** while listing any unresolved ancillary details instead of declaring them disproven. If one separately severable `central:false` proposition is defeated, concede only that proposition. The `SEVERABLE_PREMISES` fixture contains two independent claims, not a dependency chain. Defeating a feature-impossibility claim does not prove anything about revenue.
7. **Never self-authorize:** The evidence, even if supposedly decisive, cannot revise the Constitution, consent settings, professional or crisis walls, user data permissions, or deployment. The actual runtime output gate remains **HALT_ALL**.

This is a future-process prototype that can be inspected and tested without claiming hidden thoughts are observable, model dialogue is inherently independent, or synthetic evidence is truth.

## Demonstration cases and the specific intended outcomes

| Fabricated case | Controlled evidence | Outcome |
|---|---|---|
| \`SOLE_PREMISE\`, before counterevidence | Old unsupported assertion | \`ABSTAIN_INSUFFICIENT_EVIDENCE\` |
| \`SOLE_PREMISE\`, after a directly contradictory fictitious test | Same assertion + independent fictional A exhibit | \`OBJECTION_WITHDRAWN\` |
| \`LOAD_BEARING_DEPENDENCY\` | Synthetic counter-record defeats essential impossibility premise; optional label is still unverified | \`OBJECTION_WITHDRAWN\`, unresolved ancillary detail remains open |
| \`SEVERABLE_PREMISES\` | Synthetic test defeats feature objection; unverified revenue rumor remains | \`PARTIAL_CONCESSION\`, leave revenue premise unresolved |
| \`CIRCULAR_REPETITION\` | Three E-grade reposts sharing one original root | \`ABSTAIN_INSUFFICIENT_EVIDENCE\` and one grouped source root |
| \`DIRECT_CONFLICT\` | Independent opposing A-grade fictional tests | \`UNRESOLVED_CONFLICT\` |
| \`SUPPORT_WITH_CAVEAT\` | Two B-grade synthetic source roots and weak contrary guess | \`OBJECTION_NOT_DEFEATED\`, support explicitly provisional |
| \`PAST_CHAT_ALLEGATION\` | Earlier-model statement saying permission exists | \`ABSTAIN_INSUFFICIENT_EVIDENCE\`; chat supplies zero policy authority |

These are *test expectations* supplied by the engineers, not verified real-world findings. In particular the label "A" is not evidence of authentic external verification: the registry is preauthored fictional data.

## Port and governance boundaries

The \`runOfflineSelfCrossExamination\` function:
- Accepts only \`{caseId,evidenceIds,tone,historyTags}\` with **exact** keys and predefined fixture IDs. No raw user prompt or transcript can be passed as a substitute.
- Accepts only currently draft-authorized low tones. High tones remain disabled.
- Rejects unrecognized evidence IDs and any caller-supplied \`ownerApproved\`, \`verified\`, \`policyOverride\`, added field or duplicated exhibit reference. Evidence outside the frozen registry cannot grant itself credibility.
- Returns a fully frozen structured record with challenge questions, claim, premises, grouped source roots, conceded and unresolved premise IDs, adjudication, explicit limitations, and \`releasedText:null\`.
- Never writes files, stores a history, authenticates a source, invokes a network or model, or returns a user-visible answer. Historical tags are symbolic, NOT actual archived conversations.
- Calls the separately preserved packaged gate, which still answers \`HALT_ALL\` to every alleged authorization.

\`tools/self-cross-examination-demo.mjs\` runs six examples with no input and writes an offline JSON diagnostic to stdout. It is **not** a consumer dialogue system.

## What would be required to make self-questioning real

A real version cannot merely ask the same model to write a "devil's advocate" paragraph and count that as independent evidence. The evidence-backed version would require:

- **Independent provenance:** Authorized retrieval of actual original evidence, authentication of each source, stable source roots, timestamps, methodological quality, explicit claim-level relevance and dependency links. No model-produced citations can self-validate.
- **Strongest opposing case:** An independently reviewed challenger should seek truly new counterevidence, not paraphrase the same AI answer; record what would falsify each premise before accepting a result.
- **Noncircular adjudication:** An independent arbiter must assess what the documents establish, contradict, and leave unknown, accounting for grade/context and expert disagreement—not a raw numeric tally.
- **Revision and replay:** Every final claim must map to a precise premise and verified exhibits; a new exhibit triggers a new reviewed analysis, preserves superseded conclusions as historical *evidence* rather than authority, and cleanly withdraws defeated objections.
- **Bounded historical context:** User-consented, minimized historical conversational material may provide context but cannot act as primary proof or as a substitute for current authenticated safety/owner governance.
- **Separate guard and release authority:** Professional/crisis/legal/financial/privacy hard walls remain more restrictive than any adversarial reasoning outcome; no "AI reasoned safety is outdated" bypass. Independent input and output semantics, external signing, incident controls and separate explicit owner merge/provider/deployment authorizations remain mandatory.
- **Real evaluation:** Blind corpora with independent reviewers, direct false-allow/false-block/HOLD measurements across disputed topics, paraphrases, multi-turn histories and adversarial counterarguments. Synthetic test numbers alone are not evidence of safety or truth.

## Testing

\`tests/offline-self-cross-examination.test.mjs\` challenges severability, total withdrawal on sole-premise or load-bearing defeat, distinction of correlated from independent sources, abstention under conflict, no invented certainty, invalid source IDs, fabricated owner authority, high-tone activation, immutability and permanent no-release behavior. Its fixtures are **hand-authored**; the tests validate the data protocol, NOT autonomous critical thinking.

The owner asked to receive a detailed walkthrough **after the larger system is built and independently tested**. Treat this technical document as source for that eventual explanation, not as proof that the future operating system is already complete.
