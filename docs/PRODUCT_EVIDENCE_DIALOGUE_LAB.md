# BlessYourHeartAI — Evidence Dialogue Product Lab (OFFLINE DRAFT)

**Purpose:** Product-experience engineering, not another release gate. This developer-only prototype turns the existing fictional self-cross-examination protocol into a **stateful, interactive dialogue**. It is a deliberately limited step toward the owner's intended experience: make an objection, show competing evidence, identify repeated origins, revise claims, and concede when a premise is defeated.

**Run locally in an isolated V2 checkout:** `npm run demo:evidence-dialogue`. Type `/cases` to see the six fictional case cards, then `/case SOLE_PREMISE`, `/add old-assumption`, `/add independent-test-record`, `/review`, `/remove independent-test-record`, `/tone WEDNESDAY`, `/forget`, and `/stop`. This is **not** an open-ended chatbot. Arbitrary human prompts are rejected by the CLI. Do not enter private data.

## What the person can see

Each change creates a transparent developer preview displaying:
- the fixed fictional claim and each material premise;
- independent direct source-root counts FOR and AGAINST;
- duplicated reports which are NOT independent corroboration;
- the current fictional adjudication (abstain, provisional support, partial concession, complete withdrawal, unresolved conflict);
- an explicit next challenge question, uncertainty and all-fiction disclosure.

Unlike the prior one-shot demos, it holds in-memory case/exhibit selections across commands and re-examines after every addition or withdrawal. The preview changes when exhibits change. All claims, source IDs, source grades and their relationships are *hand-authored fictional fixtures*, not independently authenticated material or natural-language semantics. The written paragraphs are deterministic templates over the existing offline examiner results; they are not produced by an AI model.

SUNDAY, MONDAY and WEDNESDAY alter only an introductory phrase. `substantiveText` and adjudication remain identical. FRIDAY and SATURDAY_NIGHT remain disabled. `/forget` erases in-process fictional selections; `/stop` irreversibly clears and halts the session. This is not verified privacy or durable memory deletion for real people.

## Architectural boundaries

- `workbench/evidence-dialogue-lab.mjs`: stateful non-runtime preview controller with **private** state; validates exact event keys; accepts only preauthored case/exhibit IDs. Calls `runOfflineSelfCrossExamination` without editing that existing protocol.
- `tools/evidence-dialogue-cli.mjs`: interactive terminal shell that allows only commands. No arbitrary human text, logging, persistence or network interfaces. It prints clearly marked **fictional developer preview** text.
- `tests/evidence-dialogue-lab.test.mjs`: proves evidence-driven changes, two-sided conflict, source-root deduplication, load-bearing withdrawal, no invented revenue conclusion, tone semantic parity, forged authority rejection, reset and terminal halt, and a piped end-to-end terminal session.

The existing source allowlist, parser-backed static module graph and repeatability diagnostics continue to run. This workbench is excluded from the isolated four-file runtime bundle. **The actual runtime `src/output-gate.mjs` remains unconditionally `HALT_ALL`.** All return objects explicitly flag `delivered:false`, `liveModelCalled:false`, `releaseAuthorized:false`; preview strings cannot become production output authority.

## The real gaps we must not conceal

This is a *product interaction prototype*, not a trained or integrated language model, verified source retrieval, trustworthy evidence adjudicator, semantic medical/legal/financial safety system, consent workflow or production chat. It never processes a genuine open-ended question or personalized circumstance. A claim-specific grade in the old fictional registry does not make a real claim true. The CLI is not designed for general public use and should not receive private transcripts. There is no retained memory, account, database, provider, billing or voice. A future model would need independently authenticated input and output checks, privacy protections, real evaluation, bounded data handling, and separate explicit owner authorizations before any API call, deployment or beta.

This work does **not** satisfy any complete G01–G10 release gate. G02 remains open even after the prior offline improvements. The owner-ratified Constitution has exact SHA-256 `fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c` and is not modified by this PR.

**Next genuine product engineering step after independent review:** design a separable typed provider-neutral conversation *port* that can propose candidate text to a mock reviewer without letting that candidate deliver itself, and define a privacy-controlled source/evidence UI. Do not connect a paid or free live model without new express owner authorization and unresolved G03/G05/G07/G08/G09 safeguards. Never treat an Argon offline PASS as beta or release approval.

**Governance:** This branch is DRAFT, unmerged. Require exact-commit Argon re-review and explicit human-owner merge permission. Product name is **BlessYourHeartAI**; informal nicknames do not enter product code or source identifiers.
