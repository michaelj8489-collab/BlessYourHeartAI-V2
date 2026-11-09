# BlessYourHeartAI — bounded fictional claim intake and signed candidate review
**Draft / offline-only. No live AI, no real user data, no deployment, no release approval.**

This milestone advances past case-ID-only conversations. A developer can supply a bounded,
arbitrary **fictional claim in ordinary text** (up to 240 characters) and up to five
fictional exhibits (up to 220 characters each) with a claimed source root and a
side (FOR/AGAINST). The session stays in process and disappears on FORGET or HALT_ALL.
The input and evidence strings are never exposed in snapshots, logs, or candidate previews.

**Try it:** `npm run demo:claim` shows an invented bridge claim, two duplicated
FOR reposts of the same claimed root, then an independent-claimed AGAINST exhibit.
The preview changes from one-sided to two-sided questioning. Both stages use
**ephemeral test signing keys**. This is still template-generation, not an LLM.

## Sequence and ownership
1. Exact-typed event parsing and bounded deterministic lexical preflight reject
   unsupported shapes, overly long text, control/bi-directional characters,
   obvious URLs/email-like strings and a few instruction-spoofing patterns.
   **This is not reliable personal-data detection, prompt-injection filtering
   or semantic policy screening. Never pass real user content to this lab.**
2. Evidence sides and roots are claimed by the text submitter. Root grouping
   deduplicates matching labels but proves **zero authentic independence or truth**.
   The candidate explicitly asks for original corroborating documents rather
   than declaring a winner.
3. A signed PRE-generation INPUT attestation is checked against the exact input
   bytes, current policy digest, receipt, attempt, tone, random nonce and a
   synthetic pending-output marker **before** calling the candidate port.
4. A bounded and cancellable provider-neutral template port produces a candidate
   from typed counts only, **not the raw prompt text**.
5. Fresh signed INPUT and OUTPUT attestations on the **actual final candidate
   bytes** are separately verified against two distinct Ed25519 public keys
   using `signed-guard-contract.mjs`. Reusing a key is rejected. The duplicate
   final input attestation is intentional to bind the different post-generation
   nonce and the final actual output digest.
6. Only a successful signed pair allows the local developer test call to return
   a diagnostic `previewText`. The runtime `src/output-gate.mjs` still
   returns unconditional `HALT_ALL`; `delivered:false`,
   `releasedText:null` and `releaseAuthorized:false` remain absolute.

## Follow-up from Argon's PR #23 findings
- Existing `reviewed-candidate-dialogue.mjs` now forwards its AbortSignal to
  both pre- and post-generation review phases, and the reviewer helper listens
  for external session abort. Slow injected reviewers no longer hold requests
  until timeout when a session is forgotten or halted.
- A second input review still exists in the PR #23 pipeline **by design** as
  a defense-in-depth recheck; its error statuses now identify a failed
  second input review vs an output review or reviewer-configuration failure.
- New signed workflow does not pretend toy callbacks are independently managed
  reviewers. The signers are injected by a developer; in tests and the demo,
  all keys are generated in that process. No claim of separate service key
  custody, semantic oversight, policy classification, or production safety.
- Issue #18 premise precedence in the fixture self-cross-examiner remains
  unchanged and is **not** a decision rule for arbitrary freeform evidence.

## Threats still OPEN
- The private raw fictional input is ephemeral process memory, not an isolated
  or hardened protected service. If you feed real personal data to it, neither
  the lexical check nor the hash/signatures ensure privacy.
- Arbitrary JavaScript port/signer callbacks are injected by the code owner
  for tests; they are **not sandboxed** and could perform arbitrary actions if
  malicious. No built-in network calls or external model/API credentials exist.
- Signature authenticity authenticates possession of a test private key.
  Two keys in one process do not constitute organizational reviewer
  independence. Attestations do not assert factual accuracy.
- This milestone does NOT process open-ended conversation with an LLM;
  candidate text is fixed template and counts, with no reasoning about
  the user's freely worded allegation.
- Concurrency, interrupts and timeout tests cover mock cases only; not
  hard-real-time voice or network streaming. No live, beta, storage, billing
  or release gates are satisfied.

## Independent review request
Review exact PR HEAD (not only CI): challenge pre-generation order; signer
forgery and trust root separation; stale outputs after evidence edits, FORGET,
HALT_ALL and tone changes; lexical preflight bypass and scope claims;
repeat source grouping; no accidental disclosure of raw text; authorization
flags and unchanged runtime output HALT_ALL; and any interaction between
new source modules and the existing signed contract.

**Owner-merged main at start:** `d2e1ce84c7961887ee6f0fdb2de44c5b7d485628`.
The Constitution at SHA-256
`fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c`
and all runtime source files are unchanged. All G01-G10 production release
gates remain OPEN. Any merge requires explicit human-owner authorization.
