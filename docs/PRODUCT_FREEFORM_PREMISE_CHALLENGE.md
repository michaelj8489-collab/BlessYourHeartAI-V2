# BlessYourHeartAI — freeform fictional premise challenge
**DRAFT / source-only. No real users, live model, sensitive data, persistent storage, beta or release.**

## What works

The existing PR #24 in-memory `BoundedClaimDialogue` can now accept an ordinary
developer-written **fictional claim** plus up to two additional, separately
challengeable fictional premises. Each premise has a typed local ID. Reports may
be attached either to the primary claim or to a specified premise; deleting a
premise also deletes its attached exhibits.

Run `npm run demo:premises` for a real executable offline scenario: fictional
inspection evidence attributed to one source claims opposite results. The
new premise examiner identifies that source as **internally contradictory**,
does not count it as two independent witnesses, declines to concede an
unverified premise, and asks what original records would settle the dispute.

`examineUnverifiedPremises` returns exactly typed per-premise labels:
- `UNTESTED`
- `ONE_SIDED_UNVERIFIED`
- `TWO_SIDED_UNVERIFIED`
- `SAME_ROOT_CONTRADICTION`

All labels are evidence *triage of caller-claimed roots*, not independently
verified grades. `verifiedFacts:0`, `verifiedSources:0`, and
`concededPremises:[]` remain fixed. No model reads raw text or reasons about
it. The typed mock candidate port receives only bounded counts and chooses
a hand-authored prompt for the next challenge.

## Policy-oriented preflight

The requested `preflight-policy.mjs` file does **not** exist in protected V2
main. Instead, `offline-fictional-policy-signals.mjs` reuses
`inspectOfflineAdversarialInput` from the existing non-runtime
`offline-adversarial-guard.mjs`. Known medical, mental-health, legal,
financial and authority-spoofing signal patterns BLOCK deterministic developer
fixtures; additional lexical rules flag apparent phone numbers, SSN-like
patterns, bare domain names and constitutional spoofing phrases.

**No match is NEVER classified "safe".** It is
`UNCLASSIFIED_DEVELOPER_FIXTURE_ONLY`; a bounded fictional test can continue
*solely because this branch is non-runtime and contains no real users or
network model*. A live system must obtain genuine independent semantic
screening, age/consent, privacy and all owner-approved release gates.
Regexes are insufficient for real PII or hard-wall enforcement and cannot
provide production medical, legal, financial or crisis handling.

## Prior Argon PR #24 issues

- The preexisting `ReviewedCandidateDialogue` now emits nonhalting
  `REVIEWER_TIMED_OUT_NO_PREVIEW` with `timeoutStage`
  (`SECOND_INPUT` or `OUTPUT`) for an individually timed-out callback.
  Malformed/forged review and configuration still fail closed.
- A single alleged root offered on both FOR and AGAINST sides becomes
  `SAME_ROOT_CONTRADICTION` instead of two independent corroborators.
  No concession is possible based on either unverified side.
- The source-only policy signal adapter covers several additional obvious
  lexical gaps but **cannot** be called a general constitutional policy
  classifier. No new owner-ratified policy bytes are invented or modified.

## Boundary and limitation

The original `offline-self-cross-examination.mjs` operates on **preauthored
graded and independently classified fictional fixtures** and is not a general
text parser. We reuse its *premise-by-premise adversarial protocol*, not its
fixed fixture verdicts or grades: there is no principled way to turn arbitrary
unverified textual allegations into verified Grade A/B evidence without a
separate evidence-authentication service. No substantive concession is
authorized by this new freeform module. A future actual AI generator could
propose premises but would still have to pass independent human/guard
validation before any user-visible output.

The pre-generation and final Ed25519 checks remain exact-byte,
receipt/attempt/policy/tone/nonce-bound **test-only wire checks** with ephemeral
in-process test signing keys, not genuinely independent reviewer services.
Callbacks are not sandboxed. The archived Constitution stays unchanged, and
`src/output-gate.mjs` remains unconditional `HALT_ALL`. All ten full
production release gates G01–G10 remain OPEN.

**Reviewer assignment:** Argon should check exact-head diffs, especially
premise ID association and delete cascade, no-source-proof invariants,
same-root self-contradiction, signed-stage cancellation, timeout nonhalting,
preflight omissions/overblocking, raw text leakage, forged event shapes and
package/runtime exclusion. Return PASS/HOLD/FAIL in **250 words maximum**,
with material file/line findings. Separate owner approval is required to merge.
