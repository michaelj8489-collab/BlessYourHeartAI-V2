-- Gate 2 review draft only: install AFTER independent review and owner approval.
-- Single-use OAuth state records. No age-assurance data is written here.
BEGIN;

CREATE TABLE IF NOT EXISTS bless_private.ageverif_oauth_state (
  state_hash text PRIMARY KEY CHECK (state_hash ~ '^[0-9a-f]{64}$'),
  owner_id uuid NOT NULL,
  expires_at timestamptz NOT NULL
);
ALTER TABLE bless_private.ageverif_oauth_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bless_private.ageverif_oauth_state FROM PUBLIC, anon, authenticated;

-- Called with the owner's valid Supabase JWT, never an administrative/service key.
CREATE OR REPLACE FUNCTION public.bless_ageverif_state_begin(p_state_hash text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_owner uuid := auth.uid();
BEGIN
  IF v_owner IS NULL OR p_state_hash IS NULL
     OR p_state_hash !~ '^[0-9a-f]{64}$'
     OR NOT EXISTS (SELECT 1 FROM bless_private.owner_authorization
                    WHERE owner_id = v_owner)
  THEN RETURN false; END IF;
  -- Minimal retention: clear this owner's previous attempts and expired records.
  DELETE FROM bless_private.ageverif_oauth_state
  WHERE owner_id = v_owner OR expires_at <= clock_timestamp();
  INSERT INTO bless_private.ageverif_oauth_state (state_hash, owner_id, expires_at)
  VALUES (p_state_hash, v_owner, clock_timestamp() + interval '10 minutes');
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.bless_ageverif_state_begin(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bless_ageverif_state_begin(text) TO authenticated;

-- The DELETE itself is the atomic one-time consumption, including under concurrency.
CREATE OR REPLACE FUNCTION public.bless_ageverif_state_consume(p_state_hash text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_owner uuid := auth.uid(); v_consumed text;
BEGIN
  IF v_owner IS NULL OR p_state_hash IS NULL
     OR p_state_hash !~ '^[0-9a-f]{64}$'
     OR NOT EXISTS (SELECT 1 FROM bless_private.owner_authorization
                    WHERE owner_id = v_owner)
  THEN RETURN false; END IF;
  DELETE FROM bless_private.ageverif_oauth_state
  WHERE state_hash = p_state_hash AND owner_id = v_owner
    AND expires_at > clock_timestamp()
  RETURNING state_hash INTO v_consumed;
  RETURN v_consumed IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bless_ageverif_state_consume(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bless_ageverif_state_consume(text) TO authenticated;

COMMIT;
