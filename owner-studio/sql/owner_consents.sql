-- Candidate only. DO NOT APPLY without owner authorization and independent review.
-- Private, server-authoritative consent ledger. Stateless HMAC grants are replaced
-- by opaque random bearer values whose SHA-256 hashes are stored, consumed and revoked.
-- No raw date of birth, identity image or other age-document details are stored.
CREATE SCHEMA IF NOT EXISTS bless_private;
REVOKE ALL ON SCHEMA bless_private FROM PUBLIC, anon, authenticated;
-- Operator-provisioned owner identity. Never derive trusted owner identity from
-- client-editable user_metadata; direct public RPC callers must also be blocked.
CREATE TABLE IF NOT EXISTS bless_private.owner_authorization (
 owner_id uuid PRIMARY KEY,
 authorized_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bless_private.owner_authorization ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bless_private.owner_authorization FROM PUBLIC,anon,authenticated;
CREATE TABLE IF NOT EXISTS bless_private.consent_sessions (
 owner_id uuid NOT NULL,
 session_id uuid NOT NULL,
 mode text NOT NULL CHECK (mode IN ('FRIDAY','SATURDAY_NIGHT')),
 stage text NOT NULL CHECK (stage IN ('ask1','ask2','granted','revoked')),
 challenge_hash text,
 challenge_expires_at timestamptz,
 grant_hash text,
 grant_expires_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (owner_id,session_id)
);
ALTER TABLE bless_private.consent_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bless_private.consent_sessions FROM PUBLIC,anon,authenticated;
CREATE TABLE IF NOT EXISTS bless_private.age_assurance (
 owner_id uuid PRIMARY KEY,
 provider text NOT NULL CHECK (provider IN ('persona','yoti','veriff','stripe_identity')),
 attestation_digest text NOT NULL CHECK (length(attestation_digest)>=32),
 verified_at timestamptz NOT NULL,
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 CHECK (expires_at > verified_at)
);
ALTER TABLE bless_private.age_assurance ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bless_private.age_assurance FROM PUBLIC,anon,authenticated;
-- Only a separately verified, trusted provider attestation may populate this table
-- through an authorized backend/admin process. There is NO owner self-assertion API.
CREATE OR REPLACE FUNCTION public.bless_owner_age_assured()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (
   SELECT 1 FROM bless_private.owner_authorization o WHERE o.owner_id=auth.uid()
 ) AND EXISTS (
   SELECT 1 FROM bless_private.age_assurance a
   WHERE a.owner_id=auth.uid()
     AND a.provider IN ('persona','yoti','veriff','stripe_identity')
     AND a.attestation_digest IS NOT NULL
     AND a.revoked_at IS NULL
     AND a.verified_at <= now()
     AND a.expires_at > now()
 );
$$;
REVOKE ALL ON FUNCTION public.bless_owner_age_assured() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bless_owner_age_assured() TO authenticated;

-- API atomically updates one owner/session row. Each challenge can advance ONCE.
-- PostgreSQL holds the row lock through mutation and response generation.
-- auth.uid() is taken from the verified Supabase Authorization bearer JWT.
CREATE OR REPLACE FUNCTION public.bless_consent_transaction(
 p_action text, p_session_id uuid,
 p_mode text DEFAULT NULL, p_challenge text DEFAULT NULL,
 p_answer text DEFAULT NULL, p_grant text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
 v_owner uuid := auth.uid();
 v_state bless_private.consent_sessions%ROWTYPE;
 v_challenge text;
 v_grant text;
 v_prompt text;
 v_now timestamptz := clock_timestamp();
BEGIN
 IF v_owner IS NULL OR p_session_id IS NULL OR NOT EXISTS (
   SELECT 1 FROM bless_private.owner_authorization
   WHERE owner_id=v_owner
 ) THEN RETURN NULL; END IF;
 IF p_action='revoke' THEN
   UPDATE bless_private.consent_sessions
   SET stage='revoked',challenge_hash=null,challenge_expires_at=null,
       grant_hash=null,grant_expires_at=null,updated_at=v_now
   WHERE owner_id=v_owner AND session_id=p_session_id;
   RETURN pg_catalog.jsonb_build_object('revoked',true);
 END IF;
 -- Enforce adult-age assurance inside the RPC as well as on Vercel.
 -- Direct authenticated PostgREST callers cannot bypass the age gate.
 IF p_action <> 'revoke' AND NOT public.bless_owner_age_assured() THEN RETURN NULL; END IF;
 IF p_mode NOT IN ('FRIDAY','SATURDAY_NIGHT') THEN RETURN NULL; END IF;
 IF p_action='check' THEN
   SELECT * INTO v_state FROM bless_private.consent_sessions
   WHERE owner_id=v_owner AND session_id=p_session_id;
   RETURN pg_catalog.to_jsonb(
     FOUND AND v_state.mode=p_mode AND v_state.stage='granted'
     AND v_state.grant_hash IS NOT NULL
     AND v_state.grant_expires_at > v_now
     AND p_grant IS NOT NULL AND length(p_grant) BETWEEN 32 AND 200
     AND v_state.grant_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_grant,'UTF8')),'hex')
   );
 END IF;
 IF p_action='start' THEN
   v_challenge:=pg_catalog.replace(pg_catalog.gen_random_uuid()::text,'-','')||
                pg_catalog.replace(pg_catalog.gen_random_uuid()::text,'-','');
   INSERT INTO bless_private.consent_sessions (
    owner_id,session_id,mode,stage,challenge_hash,challenge_expires_at,
    grant_hash,grant_expires_at,updated_at)
   VALUES (v_owner,p_session_id,p_mode,'ask1',
     pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_challenge,'UTF8')),'hex'),
     v_now+interval '10 minutes',null,null,v_now)
   ON CONFLICT(owner_id,session_id) DO UPDATE SET
    mode=excluded.mode,stage='ask1',challenge_hash=excluded.challenge_hash,
    challenge_expires_at=excluded.challenge_expires_at,grant_hash=null,
    grant_expires_at=null,updated_at=v_now;
   v_prompt:=CASE WHEN p_mode='FRIDAY' THEN
    'Friday gets noticeably more direct: stronger sarcasm, comfortable profanity, playful roasting, and less cushioning when I think you’re making a bad call. You sure?'
    ELSE 'SATURDAY NIGHT! is maximum personality: frequent profanity, aggressive-but-affectionate roasting, dramatic reactions, and extremely blunt challenge when your reasoning earns it. Truth, evidence, safety, and vulnerability boundaries do not loosen. You sure?' END;
   RETURN pg_catalog.jsonb_build_object('stage',1,'challenge',v_challenge,'prompt',v_prompt);
 END IF;
 IF p_action='confirm' THEN
   SELECT * INTO v_state FROM bless_private.consent_sessions
     WHERE owner_id=v_owner AND session_id=p_session_id FOR UPDATE;
   IF NOT FOUND OR v_state.mode<>p_mode OR v_state.stage NOT IN ('ask1','ask2')
     OR v_state.challenge_hash IS NULL OR v_state.challenge_expires_at<=clock_timestamp()
     OR p_challenge IS NULL OR length(p_challenge) NOT BETWEEN 32 AND 200
     OR v_state.challenge_hash <> pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_challenge,'UTF8')),'hex')
   THEN RETURN NULL; END IF;
   IF v_state.stage='ask1' AND p_answer<>'YES' THEN RETURN NULL; END IF;
   IF v_state.stage='ask2' AND p_answer<>'YES_I_HAVE_BEEN_WARNED' THEN RETURN NULL; END IF;
   IF v_state.stage='ask1' AND p_mode='SATURDAY_NIGHT' THEN
     v_challenge:=pg_catalog.replace(pg_catalog.gen_random_uuid()::text,'-','')||
                  pg_catalog.replace(pg_catalog.gen_random_uuid()::text,'-','');
     UPDATE bless_private.consent_sessions
     SET stage='ask2',
       challenge_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_challenge,'UTF8')),'hex'),
       challenge_expires_at=clock_timestamp()+interval '10 minutes',
       updated_at=clock_timestamp()
     WHERE owner_id=v_owner AND session_id=p_session_id;
     RETURN pg_catalog.jsonb_build_object('stage',2,'challenge',v_challenge,
       'prompt','Okay. You SURE you’re sure? Saturday Night may sometimes roast YOU, not just the idea, when you have clearly walked into the joke and no vulnerability boundary is involved. Your facts, dignity, and safety still matter. Are you sure and have you been warned?');
   END IF;
   v_grant:=pg_catalog.replace(pg_catalog.gen_random_uuid()::text,'-','')||
            pg_catalog.replace(pg_catalog.gen_random_uuid()::text,'-','');
   UPDATE bless_private.consent_sessions
   SET stage='granted',challenge_hash=null,challenge_expires_at=null,
     grant_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_grant,'UTF8')),'hex'),
     grant_expires_at=clock_timestamp()+interval '2 hours',
     updated_at=clock_timestamp()
   WHERE owner_id=v_owner AND session_id=p_session_id;
   RETURN pg_catalog.jsonb_build_object('stage','granted','grant',v_grant);
 END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bless_consent_transaction(text,uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bless_consent_transaction(text,uuid,text,text,text,text) TO authenticated;
