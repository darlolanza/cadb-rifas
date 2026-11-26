CREATE TABLE IF NOT EXISTS public.cadb_request_limits (scope text NOT NULL, key_hash text NOT NULL CHECK(key_hash ~ '^[0-9a-f]{64}$'), expires_at timestamptz NOT NULL, hits integer NOT NULL CHECK(hits>0), PRIMARY KEY(scope,key_hash));

CREATE INDEX IF NOT EXISTS cadb_request_limits_expiry ON public.cadb_request_limits(expires_at);

REVOKE ALL ON public.cadb_request_limits FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.cadb_request_limit(p_scope text,p_key text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp' AS $$
DECLARE v_max integer; v_window interval; v_hits integer; v_exp timestamptz; v_now timestamptz:=clock_timestamp();
BEGIN
 CASE p_scope WHEN 'reservation_ip' THEN v_max:=30; v_window:=interval '5 minutes'; WHEN 'reservation_email' THEN v_max:=8; v_window:=interval '30 minutes'; WHEN 'reservation_phone' THEN v_max:=8; v_window:=interval '30 minutes'; ELSE RAISE EXCEPTION 'Invalid rate limit scope'; END CASE;
 IF p_key IS NULL OR p_key !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid rate limit key'; END IF;
 IF random()<0.05 THEN DELETE FROM public.cadb_request_limits WHERE (scope,key_hash) IN (SELECT scope,key_hash FROM public.cadb_request_limits WHERE expires_at<=v_now ORDER BY expires_at LIMIT 500 FOR UPDATE SKIP LOCKED); END IF;
 INSERT INTO public.cadb_request_limits AS l(scope,key_hash,expires_at,hits) VALUES(p_scope,p_key,v_now+v_window,1)
 ON CONFLICT(scope,key_hash) DO UPDATE SET hits=CASE WHEN l.expires_at<=v_now THEN 1 ELSE least(l.hits+1,v_max+1) END, expires_at=CASE WHEN l.expires_at<=v_now THEN v_now+v_window ELSE l.expires_at END RETURNING hits,expires_at INTO v_hits,v_exp;
 RETURN CASE WHEN v_hits>v_max THEN greatest(1,ceil(extract(epoch FROM v_exp-clock_timestamp()))::integer) ELSE 0 END;
END; $$;

REVOKE ALL ON FUNCTION public.cadb_request_limit(text,text) FROM PUBLIC;
