# Bless Owner Studio — deployment-shaped private application

This is **one real product-integration milestone**, independent of the strictly offline BlessYourHeartAI-V2 runtime. It preserves the V2 ratified Constitution as-is (included at the exact protected-main baseline), and does not modify src/output-gate.mjs. A passing app build is not authorization to deploy unreviewed generative output or invite external beta users.

## What is implemented
- Responsive private web app, accessible only behind Vercel Authentication plus a server-verified, single-email Supabase Auth allowlist.
- Email magic-link sign-in and expiring sessions (Supabase JS); server checks current user on every provider call.
- Groq GPT-OSS 120B dialogue using the exact ratified Constitution, untrusted prior turns, bounded context, and three allowed Southern Week tones.
- Separate Groq GPT-OSS Safeguard 20B input and output checks. Nothing is displayed until both succeed; it is a useful experimental safeguard, **not** independently proven production semantic safety.
- ElevenLabs TTS only for response bytes bound to an expiring owner/session HMAC ticket. Push-to-record Groq Whisper transcription.
- Stop button cancels UI requests and playback; late replies are discarded. This does not guarantee instant remote-provider cancellation or zero cost.
- Conversation history is **ephemeral by default**. The only persistence is explicit device-local opt-in, not Supabase cloud history.
- No embedded service keys, no public user onboarding, no real-user beta authorization, no high-tone bypass.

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

Do not enable high-intensity modes; age/consent and independent safeguards are not ready. All provider endpoints require owner identity and explicit live-gate activation. Never paste API keys in chat or commit them to Git.

## Open blockers
1. OWNER_EMAIL is not yet provided, so only the Vercel SSO-protected UI can load.
2. Groq and ElevenLabs server secrets, plus the selected voice ID, are not configured in the connected Vercel project.
3. Supabase management SQL connection timed out despite ACTIVE_HEALTHY status. No secure durable cloud database was created; app history is local-only.
4. Supabase Authentication's redirect URLs must include the exact protected deployment domain; test magic link end-to-end.
5. The owner-only live path remains OFF until independent examiner review, scoped authorization and a real deployment smoke test. No 48-hour burn-in can be claimed before these checks.

## Launch bar
Auth unauthorized -> 401/403; hidden provider secrets; input/output checks fail closed; speech ticket rejects arbitrary text; late voice/text dropped after Stop; Vercel SSO on all targets; Supabase email match; owner can sign in and send a real turn; voice identity verified; privacy controls tested; deletion tested; failed provider and interruption paths tested. Repeat after every update.

Future two-person beta is a **different** release decision; it must not inherit owner-only testing authorization.
