# Bless Gate 3A / 3B: LIVE AgeVerif candidate — NOT DEPLOYED
This is a **review draft**. The existing Gate 2 TEST smoke integration stays strictly non-persistent.
No Supabase migration, Production deployment, environment variable, PR merge, Groq or ElevenLabs activation is authorized here.

## Scope
1. New service-role-only SQL RPC records a keyed 64-character HMAC digest of provider UID (bound to owner UUID and LIVE client ID). The owner's ordinary authenticated JWT cannot execute the writer. Age verification resources are fetched on the server only.
2. Production-mode endpoints still reject calls unless AGEVERIF_ENV is live, AGEVERIF_LIVE_WRITE_ENABLED=true, and separately provisioned LIVE credentials differ from TEST credentials.
3. LIVE evidence must have exact verified=true, integer threshold at least 18, exact canonical STANDARD/ENHANCED/STRICT, future integer expiry and bounded UID. TEST diagnostics never write.
4. Database verified_at is the **server observation timestamp**, not a provider field. Provider expiry is capped at 30 days. Same revoked provider digest cannot be reinstated by upsert.
5. Owner-facing LIVE button uses distinct popup callback type and channel; returns success only when trusted SQL write succeeded. Reload is necessary to refresh mode availability.
6. No raw UID, country or provider token leaves the private exchange, and no method (e.g. Yoti) is inferred from resources.

## Separate approvals and tests required
- Independent exact integrated-diff review by Argon of SQL, Node endpoints, UI, source allowlist and test cases.
- Confirm live Supabase constraint name and permission schema. SQL is NOT yet applied to any database.
- Perform authorized real PostgreSQL tests: anon/authenticated call denied, service_role writer only; wrong owner; expiry; revoked same digest; fresh UID reverify; concurrent writes; DB unavailable.
- Verify service_role token can be used only by protected Vercel server code and is rotated/protected. It bypasses RLS broadly and deserves security review.
- Verify AgeVerif LIVE credentials are ACTIVE and distinct, correct registered redirect and provider account; test exchange with genuine provider proof.
- Any Production deployment requires separate owner approval; LIVE environment/config flip is **another** separate owner approval.
- All-five Southern Week first LIVE conversation rule is unchanged. Completing age verification does NOT activate Groq/ElevenLabs or high-tone flags.

## Proposed server-only Production variables (DO NOT SET YET)
AGEVERIF_ENV=live
AGEVERIF_LIVE_WRITE_ENABLED=true
AGEVERIF_LIVE_CLIENT_ID (secret provider config)
AGEVERIF_LIVE_CLIENT_SECRET (secret)
AGEVERIF_REDIRECT_URI=https://blessyourheartai.live/api/age-callback
SUPABASE_SERVICE_ROLE_KEY (legacy service_role JWT; high-privilege, never client-side)
AGEVERIF_ATTESTATION_HMAC_KEY (new independently random >=32-char secret)
The existing owner-only authentication and Gate 2 TEST keys remain separate.

## Provider contract
https://docs.ageverif.com/oauth2.html (checker/token/resources)
https://docs.ageverif.com/external-api (separate TEST and LIVE configuration)

**Open policy question:** owner approval of 30-day assurance cap, and whether using broad service_role credential is acceptable or should be replaced by a narrower backend authority.


## 2026-11-12 live database preflight compatibility correction
The owner ran two read-only SQL Editor checks against the actual Bless Supabase database:
- `bless_private.age_assurance` and `bless_private.owner_authorization` exist; authorized owners = 1; assurance rows = 0.
- Existing constraint `age_assurance_provider_check` admits `ageverif_yoti`, `ageverif_face_age`, `persona`, `yoti`, `veriff`, and `stripe_identity`. This differs from the historical SQL snapshot committed to GitHub. The Gate 3A migration MUST preserve all installed providers and add generic `ageverif`, not remove the method-specific names.
- The database rejected `pg_catalog.least(timestamptz,timestamptz)` with error 42883. Replaced with PostgreSQL's unqualified `LEAST(...)`.
- **Previous Argon sign-off predates this delta.** Require a fresh exact-commit review of the SQL correction before executing anything. No migration or production action is included in this patch.
