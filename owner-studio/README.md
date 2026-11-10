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
- No embedded service keys or public user onboarding. Friday/Saturday Night consent machinery is coded but activation remains gated.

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
- Friday confirmation uses a server-authenticated signed challenge. Saturday requires TWO sequential server-signed challenges and separate responses. The chat endpoint independently validates a short-lived owner/session/mode-bound proof before Groq is called.
- Lowering intensity is immediate. Consent grants are ephemeral (not stored with saved conversation history) and expire within two hours.
- KNOWN REVIEW ISSUE: signed proof replay and server-side durable revocation are not yet solved. Independent Argon examination must assess this before any high-tone activation.
- The current Preview keeps HIGH_TONES_ENABLED, HIGH_TONES_REVIEW_APPROVED and AGE_ASSURANCE_VERIFIED unset/false. Config flags cannot independently establish real age verification, review or safety.

## Open blockers
1. OWNER_LIVE_ENABLED is still OFF. No real owner generative first turn or speech playback has been independently verified.
2. Current PR must receive independent Argon review of the precise new head and explicit owner approval before any live or high-tone activation.
3. No public or invited beta is authorized. High-tone age assurance and consent replay/revocation remain review gates; do not assert completion from source tests.
4. Owner login is working via email/password (not magic link); the original README instructions were stale.
## Launch bar
Auth unauthorized -> 401/403; hidden provider secrets; input/output checks fail closed; speech ticket rejects arbitrary text; late voice/text dropped after Stop; Vercel SSO on all targets; Supabase email match; owner can sign in and send a real turn; voice identity verified; privacy controls tested; deletion tested; failed provider and interruption paths tested. Repeat after every update.

Future two-person beta is a **different** release decision; it must not inherit owner-only testing authorization.
