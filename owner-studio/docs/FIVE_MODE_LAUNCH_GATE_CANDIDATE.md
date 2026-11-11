# Bless Owner Studio — Five-Mode Launch Security Candidate
**Date:** 2026-11-10
**Status:** DRAFT / UNMERGED / NOT DEPLOYED TO THE DATABASE / LIVE OFF
**Source base:** reviewed PR #28 HEAD `62d1def0b515f396f9ca695cc4f6f3012d8bd840`
**Owner release rule:** ALL FIVE Southern Week modes completed and independently validated before ANY live first-conversation test. No partial launch.

## Implementation in this candidate branch
- Sunday, Monday, Wednesday remain present. Friday and Saturday Night's owner-approved tone prompts and onboarding wording remain unchanged.
- `lib/consent.js` calls the server-side Supabase RPC ledger instead of trusting revocable-looking but actually stateless HMAC tokens.
- `sql/owner_consents.sql` defines a private RLS-protected owner allowlist, a hashed opaque-token consent ledger, an age-attestation record, and authenticated RPCs with atomic `FOR UPDATE` challenge consumption.
- Friday must explicitly answer stage 1; Saturday Night must separately answer stage 1 then stage 2. Replaying a consumed challenge cannot create another grant.
- An elevated reply requires a current grant before the model call and again after its output safeguard. A speech ticket rechecks current grant and age attestation at the TTS endpoint.
- Browser revocation stops current audio/network work and drops permission instantly; server-side revoke is attempted even with the live gate OFF. On a network failure, the client warns that revocation is not confirmed and prevents elevated re-selection until it succeeds. Same-session revocations are serialized.
- Changing conversations, forgetting a conversation, or logging out closes cached elevated permission and requests server revocation. Recent local voice tickets cannot bypass server revocation.
- `/api/me` exposes high-tone readiness only to an authenticated owner whose trusted age attestation is currently valid. `/api/config` never advertises age assurance to anonymous browsers.
- Source allowlist updated for seven added/missing files. No constitutional CORE amendments.

## Essential unfinished launch steps — NO SHORTCUTS
1. **Independent database review and install:** The SQL file is a proposed migration, NOT applied to the existing Supabase database. Review `SECURITY DEFINER` functions, `auth.uid()`, schema permissions, RLS, RPC availability, and concurrency behavior. Stage and transaction-test it before any authorized database deployment.
2. **Genuine age verification:** Select and contract a suitable independent verification provider; obtain a real adult-age attestation. Implement and independently review a trusted provider-side callback / operator import. Only then seed `bless_private.age_assurance` with a minimal provider reference digest, timestamps and revocation status. An env flag or owner self-report MUST NOT populate the table.
3. **Owner authorization record:** Once the Supabase owner Auth UUID is verified, provision `bless_private.owner_authorization` through a privileged operational process. Neither a client JWT nor browser metadata can write this allowlist.
4. **Cross-request and adversarial tests against a real staging Postgres:** Replays, concurrent confirmations, wrong owner/session/mode, expiry, low-to-high transition, revoked grant while Groq runs, old ticket after revoke, request abortion, database outage, malformed request, missing age proof, provider outage, age-attestation expiry and revocation.
5. **Broader product QA:** All FIVE tone scripts and permission prompts, live Ms. Harris voice identity/latency, STT, large audio, multi-session persistence/deletion, privacy, safety boundary false positives, device/browser logout, access protection, failure recovery, age/privacy consent, emergency notice governance. Fixed 911/988 non-generative notice is separately undecided by owner; do not implement autonomous crisis counseling.
6. **Full root CI and exact-head Argon review**, then owner explicitly authorizes a complete five-mode launch test. Never infer permission from a build or a previous partial review.

## Threat model and tradeoffs
| Threat | Containment | Remaining verification |
| --- | --- | --- |
| Captured elevated grant replay after withdrawal | DB hash record is revoked before next authorized use | Real DB race tests; remote stream termination delay |
| Repeated Saturday stage-1 response | DB `FOR UPDATE` consumes original challenge and rotates new token | Two concurrent request tests in staging |
| Browser bypasses consent GUI | Server rejects absent/invalid token and requires staged answers | Authenticated owner can still drive the server flow intentionally; user agency applies |
| Non-owner directly calls Supabase RPC | DB `owner_authorization` allowlist plus `auth.uid()` | Verify direct REST unauth/nonowner access fails |
| Stale age flag or forged self-report | Provider-backed private age record and expirations required, separate config flags | Actual verified-provider integration still absent |
| Ledger outage | Fail closed; no high-tone response, speech or new grant | Load/failure tests |
| Client change race | Stop/epoch invalidation, server recheck, coalesced revoke requests | Real browser/mobile validation |
| Secret exposure and PII | Public Supabase key + owner bearer only, private tables, hash fingerprints | Inspect production data/permissions; provider retention audit |

## Release gates and rollback
The only acceptable all-five live condition requires:
`OWNER_LIVE_ENABLED=true`, `HIGH_TONES_ENABLED=true`, `HIGH_TONES_REVIEW_APPROVED=true`, and `AGE_ASSURANCE_VERIFIED=true` in an expressly authorized environment, **plus** a valid server-side age attestation, owner authorization, verified database schema, independent sign-off, and express owner approval.

**Current reality:** `OWNER_LIVE_ENABLED=false`, all three elevated flags absent/off. Do not change them, deploy SQL to a customer database, merge this candidate, launch beta, or call paid provider models on the strength of this draft.

Emergency containment: disable the live and high-tone gates, revoke the current owner/session ledger grants through the protected API (when authorized), stop playback, and roll back the draft Preview. Never rewrite or bypass the protected V2 Constitution.

## Review instructions
Audit new/changed files at the draft branch's exact Git commit, not a prior PR #28 packet. The reviewed original owner's exact welcome copy and golden audio SHA-256 pins must remain unchanged. Source-backed findings need PASS / BLOCK / INCONCLUSIVE and file/line evidence. Tests running in mocks prove implementation wiring, NOT actual Supabase transaction correctness or verified adult age.
