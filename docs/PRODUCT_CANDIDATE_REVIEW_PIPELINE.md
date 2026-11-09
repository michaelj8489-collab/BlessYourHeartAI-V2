# BlessYourHeartAI — Candidate Generation + Adversarial Review Pipeline
**Status: DRAFT. Offline product engineering only. Not a live model or product release.**

This is the next product milestone after the owner-merged interactive fictional Evidence Dialogue Lab (PR #22). Rather than repeat one-shot fixture tests, it connects one stateful case/exhibit session to a **typed candidate port** and staged mock review. A fictional challenge can change, and a new candidate is produced and reviewed for the new state. The product name is always **BlessYourHeartAI**.

## Try the working example

In a local isolated checkout, run `npm run demo:candidate`. The output is a self-contained JSON demonstration: a fictional unsupported objection is first withheld; adding a fictional contradictory exhibit results in a re-reviewed proposed concession. The demo ends by forgetting fictional exhibits and permanently halting the session. It produces **developer diagnostic previews**, not user-facing model output.

## Pipeline

1. `EvidenceDialogueLab` receives exact registered synthetic case/exhibit commands; arbitrary text and all other injected event fields are rejected.
2. A single current synthetic `REVIEW` provides the adjudication, case ID, revision and low tone. The request is constructed internally as a bounded, fixed `FICTIONAL_CASE:...;VERDICT:...;REV:...` token string. No conversation content is loaded from a user or stored.
3. `reviewOfflineInputBeforeCandidate` invokes a distinct injected input reviewer **before calling generate()**. BLOCK, UNCERTAIN, exception, invalid envelope or timeout prevents candidate generation.
4. Only then does the default `cannedCandidatePort.generate({request,signal})` produce one hand-authored fictional candidate. A timeout, malformed receipt or malformed result denies a candidate and may halt the offline session.
5. `evaluateOfflineSemanticReview` independently rechecks input and invokes the output reviewer against the exact proposed candidate. The built-in reviewers match a fixed reply catalog by byte comparison, not semantic judgment. BLOCK/uncertainty/failure never produces a candidate preview.
6. Only an exact mock ACCEPT outcome permits the *development surface* to return `previewText`. It ALWAYS also returns `delivered:false`, `releasedText:null`, `releaseAuthorized:false`, and actual `gateAction:'HALT_ALL'`. A preview is not a permitted runtime answer.
7. Mutating the fictional case, evidence or tone, revoking with FORGET, or halting invalidates outstanding work. Late generations and reviewer results are discarded.

## Reviewed Argon notes from PR #22

- Sixth `SUPPORT_WITH_CAVEAT` case now has a regression for provisional support remaining unchanged when a weak opposing assertion is added.
- Selecting the same case or tone is a no-op, rather than clearing exhibits or fabricating a new revision.
- The product dialogue caches the latest examiner adjudication rather than evaluating the examiner twice for each evidence mutation.
- Inherited central-premise-versus-conflict priority remains in the older examiner and is **not changed** here; Issue #18 still requires distinct design review before altering semantics.

## Essential limitations

- `workbench/offline-candidate-port.mjs` is a canned **mock** implementation, NOT actual generative AI, no matter how convincingly it formats text. It does not reason over arbitrary prompts, verify real sources or independently judge truth.
- `workbench/offline-candidate-reviewers.mjs` is two different callbacks with matching synthetic output catalogs. Different IDs/callbacks are **not independent trusted safety domains**. The post-generation reviewer is not a trained semantic safety system; an injected ALLOW can be wrong. No signed attestations, managed reviewer key custody, production containment or data policies exist.
- A developer may inject arbitrary JavaScript callbacks for tests; they are **not sandboxed**. This is not an authorization to connect a live provider. No built-in code path makes a network request, charges a model API, opens voice, stores a private record or deploys anything. A future external service requires explicit owner approval and separate safety/privacy/cost safeguards.
- Data in mock candidate previews comes ONLY from hand-authored fictional registry values. Nothing here authorizes public or private real-user testing, storage, retention, authentication, model transport, or release.
- Timing/review simulations show local race handling, not verified live streaming/voice interruption. No claims of exhaustive semantic truth or production safety follow from passing tests.
- Historical conversational material has zero constitutional or output authority. The one ratified Constitution at SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c` remains unchanged. Packaged `src/output-gate.mjs` remains unconditional `HALT_ALL`; the draft workbench is excluded from the runtime artifact. G01–G10 complete release gates all remain OPEN.

**Independent reviewer assignment:** Challenge exact pre-generation ordering, fake-reviewer separation claims, output substitutions, malformed completion, timeout and stale response/consent after revocation, correct source-root and concession behavior, conservative treatment of conflicting evidence, and whether any preview can escape runtime. Return PASS/HOLD/FAIL for the exact PR HEAD. **Human owner authorization is required for any merge.**
