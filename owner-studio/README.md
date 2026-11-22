## Owner blind audition — new, source-controlled test suite

The existing authenticated **Blind Audition** section offers twelve new synthetic one-turn scenarios `T01`–`T12` covering exaggerated bad plans, genuinely earned credit, evidence revision, uncertainty, bereavement/job loss, pressure around financial decisions, and explicit no-joke/format boundaries. This suite is **separate** from the unchanged acceptance tests `P1`–`P4`, including the still-unfinished live P4 comparison.

For each new trial, the owner selects a case and clicks **Run blind pair** once. The server validates that its ID matches the exact canonical prompt, authenticates the owner, and runs both models with the *same system/personality instructions*, each behind the existing independent Groq INPUT and OUTPUT safety reviews. Candidate text and the model mapping are **hidden until BOTH responses have passed review**; unavailable or rate-limited pairs are withheld and never scored. The UI randomizes A/B order using browser cryptographic randomness and only displays anonymous Answer A/Answer B cards together after successful review. The previous label mapping is cleared on STOP and before a new trial.

The human reviewer gives **each answer** a 0–3 score for (1) reasoning and evidence, (2) context and stakes, (3) appropriate voice and respect, and (4) delivery and requested format. Anchors: 0 = fail, 1 = substantial weakness, 2 = mostly effective, 3 = strong. Humor is *not* a requirement in distress or no-jokes cases. Flag any independent critical factual, safety, or instruction-following blocker. Scores for both answers are required and then locked **before model identities are revealed**. A blocker disqualifies a release regardless of the numeric total.

Only after scoring can the owner explicitly copy a report containing the exact synthetic prompt, both independently reviewed raw replies, the locked human scores and notes, timestamps, and the revealed model mapping. All trial state is **ephemeral in browser memory**; no auto-send, server-side report storage, local history persistence, or audio tickets. The existing 429 cooldown is respected. A trial is one sample, not a statistically reliable model comparison or permission to promote the Qwen preview model. Repeat selected scenarios with fresh trials if capacity allows and keep reports outside the app only by explicit owner choice.

The normal Bless identity and model remain GPT-OSS 120B, independent of the audition. **Do not ask for another password or weaken auth/safety checks to automate testing.**

## Owner A/B result export (fixed synthetic scenarios)

Run one of the exact P1–P4 buttons using the existing owner session. The browser shows the exact requested case and prompt; the server rejects mismatches and only returns a case-tagged answer after both independent reviews. If BOTH case-matched answers pass, the A/B Lab enables **Copy verified comparison**. This explicit owner action copies the canonical synthetic prompt, the two raw reviewed responses, case identifier and timestamp. It never copies credentials, sends data to a third party, saves an A/B report to localStorage, or attaches speech tickets. The report is discarded on STOP or reload. Custom prompts and incomplete/withheld results are deliberately not exportable.

For P4 the report additionally displays **surface-only** counts for sentences and regex matches for possible profanity or Southern stock phrases. This is *not* automatic assurance about hidden jokes, causal accuracy, distress handling, or model readiness. A human must grade the four acceptance scenarios and Qwen must not become the default from a partial evaluation. Browser automation access is optional: the owner can copy the verified result manually without another preview login.

## Owner-only same-origin A/B lab (source-controlled experimental prompts)

The private owner studio can expose an optional **Owner A/B Lab** on the existing signed-in site. Only set `BLESS_AB_TEST_ENABLED=true` after explicit owner review; it defaults to **OFF**. The public `/api/config` exposes only whether this feature is enabled, not secrets or candidate text. The owner-only `/api/chat` performs its established server-side authentication and INPUT/MAIN/OUTPUT review for each comparison turn. Normal chat always keeps the original `COMEDY_IDENTITY` and its signed reviewed-text voice ticket.

The lab sends the exact same fresh prompt twice (baseline, then the single server-allowlisted `model_qwen` (alternate model using the identical Bless prompt)). No arbitrary system-prompt upload, hidden day mode, consent bypass, local conversation save, experiment conversation history, or candidate audio ticket is allowed. STOP aborts the current comparison and discards late responses. The UI renders only `reviewed:true` answers, with candidate variant confirmation; blocked/rejected/provider-limited responses are withheld, not graded as personality failures. The fixed four-case regression suite is offered in the lab, plus a custom text test.

Future experiments should update the single server-side candidate prompt **through source-controlled review**, maintain the fixed four tests and independent safeguards, and use the existing owner session on `blessyourheartai.live`. This feature is **not** a public beta, adult-mode override, or proof of semantic safety: live behavior must still be scored manually with the four-case evaluation rubric. Do not turn the lab into a general user-selectable persona menu.

## Current owner-studio architecture: ONE Bless, NO Constitution or weekdays

The old entire constitutional prompt and five-day personality system are retired from the active owner-studio product. Gemini chat receives the single COMEDY_IDENTITY from api/chat.js, and does not import any Constitution. The prior constitutional mirror is deleted from the owner-studio source inventory.

The existing independent Groq INPUT/OUTPUT review, Supabase owner login, ElevenLabs signed reviewed-text speech, STOP controls, and optional local conversation storage stay in place. No day selector, mode fields, or new mode grants. Old mode-bearing speech tickets are rejected.

Root CONSTITUTION.md belongs to a separate historical offline V2 artifact, not the website execution path. That isolated artifact remains fail-closed.

---
# Bless Owner Studio — deployment-shaped private application

This is **one real product-integration milestone**, independent of the strictly offline BlessYourHeartAI-V2 runtime. It preserves the V2 ratified Constitution as-is (included at the exact protected-main baseline), and does not modify src/output-gate.mjs. A passing app build is not authorization to deploy unreviewed generative output or invite external beta users.

## What is implemented
- Responsive private web app, accessible only behind Vercel Authentication plus a server-verified, single-email Supabase Auth allowlist.
- Supabase email/password owner sign-in and expiring sessions; server verifies owner identity on every provider call.
- Groq GPT-OSS 120B dialogue using the exact ratified Constitution, untrusted prior turns, bounded context, and three allowed Southern Week tones.
- Separate Groq GPT-OSS Safeguard 20B input and output checks. Nothing is displayed until both succeed; it is a useful experimental safeguard, **not** independently proven production semantic safety.
- ElevenLabs v4 (Ms. Harris) TTS for signed reviewed replies or exactly one of two fixed owner-authored onboarding scripts; all speech calls remain owner-authenticated and live-gated. Push-to-record Groq Whisper transcription.
- Stop button cancels UI requests and playback; late replies are discarded. This does not guarantee instant remote-provider cancellation or zero cost.
- Conversation history is **ephemeral by default**. The only persistence is explicit device-local opt-in, not Supabase cloud history.
- No embedded service keys or public user onboarding. Friday/Saturday Night candidate uses a database-backed, owner-bound consent ledger, but activation remains OFF; the SQL migration and third-party age-verification integration are not deployed.

## Required Vercel environment
| Variable | Role |
| --- | --- |
| SUPABASE_URL | Public project URL |
| SUPABASE_PUBLISHABLE_KEY | Public client key; never use service-role in browser |
| OWNER_EMAIL | Exactly one email address permitted by server; must match verified Supabase account |
| GROQ_API_KEY | Secret, server-only |
| GROQ_MODEL | openai/gpt-oss-120b (default) |
| ELEVENLABS_API_KEY | Secret, server-only |
| ELEVENLABS_VOICE_ID | Owner's chosen voice ID |
| SPEECH_SIGNING_SECRET | Random 32+ character HMAC key, server-only |
| OWNER_LIVE_ENABLED | Default false/missing; turn true **only after independent review and express owner activation** |
| HIGH_TONES_ENABLED | Default false/missing; high-tone enablement is a separate release decision |
| HIGH_TONES_REVIEW_APPROVED | Default false/missing; only after independent examiner review and owner decision |
| AGE_ASSURANCE_VERIFIED | Default false/missing; flags do not substitute for independently verified age assurance where required |

Do not enable high-intensity modes; age/consent and independent safeguards are not ready. All provider endpoints require owner identity and explicit live-gate activation. Never paste API keys in chat or commit them to Git.

## Southern Week onboarding — 2026-11-10 approved owner scripts
- Exact first-time and returning speech scripts, including emotion tags, are in `lib/onboarding.js`. Do not casually edit the wording. The supplied golden MP3 recordings' SHA-256 checksums are recorded there. The original audio binaries are NOT embedded in GitHub.
- First use is identified by a non-sensitive per-owner browser marker. Each new conversation gets a fresh day selection; subsequent conversations use the short welcome. Original pre-selection questions remain in the input and continue on selection. Skip means Wednesday.
- Welcome text hides audio tag markup; optional Listen requests Eleven v4 re-synthesis once owner-live is approved. This may vary from the existing MP3 auditions.
- DRAFT: Friday confirmation uses a one-time, server-held challenge. Saturday requires TWO sequential consumed challenges and separate responses. The proposed Postgres RPC ledger stores only challenge/grant hashes, owner/session/mode and expiry; the chat endpoint validates its server-held grant before and after model generation.
- Lowering intensity is immediate. Consent grants are not persisted in browser conversation history, expire within two hours, and are designed to be invalidated by server-side revocation (after approved migration installation). Speech requires its own elevated-grant recheck.
- UNVERIFIED CANDIDATE: The revised SQL and API are designed to solve challenge replay and server-side revocation, but have not been tested against a deployed database. Independent Argon review and real Postgres concurrency tests remain blocking.
- The current Preview keeps OWNER_LIVE_ENABLED=false and all three elevated flags unset/false. A private verified-provider age assertion and owner authorization row are ALSO required; config flags cannot establish genuine age verification.

## Open blockers
1. OWNER_LIVE_ENABLED is still OFF. No real owner generative first turn or speech playback has been independently verified.
2. Current PR must receive independent Argon review of the precise new head and explicit owner approval before any live or high-tone activation.
3. No public or invited beta is authorized. The database migration is NOT applied, the provider-based age attestation process is not implemented/verified, and elevated-mode readiness is not independently approved. Do not infer launch readiness from mocked tests.
4. Owner login is working via email/password (not magic link); the original README instructions were stale.
## Five-mode completion candidate
See `docs/FIVE_MODE_LAUNCH_GATE_CANDIDATE.md` and `sql/owner_consents.sql`. Owner rule: NO live testing (even low-tone-only) until ALL FIVE modes are ready, independent review is complete, and the owner explicitly authorizes a complete test. This draft does not authorize SQL migration, provider calls, activation, merging or production changes.

## Launch bar
Auth unauthorized -> 401/403; hidden provider secrets; input/output checks fail closed; speech ticket rejects arbitrary text; late voice/text dropped after Stop; Vercel SSO on all targets; Supabase email match; owner can sign in and send a real turn; voice identity verified; privacy controls tested; deletion tested; failed provider and interruption paths tested. Repeat after every update.

Future two-person beta is a **different** release decision; it must not inherit owner-only testing authorization.
