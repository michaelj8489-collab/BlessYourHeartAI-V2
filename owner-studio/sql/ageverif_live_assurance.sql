-- Gate 3A draft only: DO NOT APPLY without exact-head review & owner authorization.
-- Corrected after READ-ONLY database preflight: installed age_assurance_provider_check
-- includes ageverif_yoti and ageverif_face_age; preserve both along with old providers.
-- PostgreSQL LEAST() is a special SQL expression and must not be schema-qualified.
BEGIN;
ALTER TABLE bless_private.age_assurance
 DROP CONSTRAINT age_assurance_provider_check;
ALTER TABLE bless_private.age_assurance
 ADD CONSTRAINT age_assurance_provider_check
 CHECK(provider IN ('ageverif_yoti','ageverif_face_age','persona','yoti','veriff','stripe_identity','ageverif'));
CREATE OR REPLACE FUNCTION public.bless_owner_age_assured()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (
  SELECT 1 FROM bless_private.owner_authorization o WHERE o.owner_id=auth.uid()
 ) AND EXISTS (
  SELECT 1 FROM bless_private.age_assurance a WHERE a.owner_id=auth.uid()
   AND a.provider IN ('ageverif_yoti','ageverif_face_age','persona','yoti','veriff','stripe_identity','ageverif')
   AND a.attestation_digest IS NOT NULL AND a.revoked_at IS NULL
   AND a.verified_at<=pg_catalog.clock_timestamp()
   AND a.expires_at>pg_catalog.clock_timestamp()
 );
$$;
REVOKE ALL ON FUNCTION public.bless_owner_age_assured() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bless_owner_age_assured() TO authenticated;
-- Provider does not return verified_at; the DB records server observation time.
-- Only the backend with a service-role JWT can write. Browser JWT cannot EXECUTE.
CREATE OR REPLACE FUNCTION public.bless_ageverif_record_assurance(
 p_owner_id uuid,p_attestation_digest text,p_assurance_level text,
 p_age_threshold integer,p_expires_at timestamptz
) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_now timestamptz:=pg_catalog.clock_timestamp();v_result uuid;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role'
    OR p_owner_id IS NULL OR p_attestation_digest IS NULL
    OR p_attestation_digest !~ '^[a-f0-9]{64}$'
    OR p_assurance_level NOT IN ('STANDARD','ENHANCED','STRICT')
    OR p_age_threshold IS NULL OR p_age_threshold<18
    OR p_expires_at IS NULL OR p_expires_at<=v_now
    OR NOT EXISTS (SELECT 1 FROM bless_private.owner_authorization
                   WHERE owner_id=p_owner_id)
 THEN RETURN false; END IF;
 INSERT INTO bless_private.age_assurance AS a
   (owner_id,provider,attestation_digest,verified_at,expires_at,revoked_at)
 VALUES (p_owner_id,'ageverif',p_attestation_digest,v_now,
  LEAST(p_expires_at,v_now+interval '30 days'),NULL)
 ON CONFLICT(owner_id) DO UPDATE SET
   provider=excluded.provider,attestation_digest=excluded.attestation_digest,
   verified_at=excluded.verified_at,expires_at=excluded.expires_at,revoked_at=NULL
 WHERE a.revoked_at IS NULL OR a.attestation_digest<>excluded.attestation_digest
 RETURNING owner_id INTO v_result;
 RETURN v_result IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bless_ageverif_record_assurance(uuid,text,text,integer,timestamptz)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bless_ageverif_record_assurance(uuid,text,text,integer,timestamptz)
 TO service_role;
COMMIT;
