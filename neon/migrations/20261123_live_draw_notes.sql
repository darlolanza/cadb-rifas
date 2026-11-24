-- CADB Rifas · Sorteo digital inmutable (Neon PostgreSQL)

-- Ya aplicada en production, 2026-11-23. Archivo reproducible para nuevas ramas/bases.

-- Requiere migrations 20261122_initial y 20261123_raffle_draws.

-- No crear ventas, números de rifa ni ejecutar el sorteo como parte de la migración.

ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS digital_draw_approval_ref text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.raffle_live_draws (
  raffle_id uuid PRIMARY KEY REFERENCES public.raffles(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'started' CHECK (status IN ('started','confirmed')),
  eligible_numbers integer[] NOT NULL CHECK (coalesce(array_length(eligible_numbers,1),0) > 0),
  winner_number integer NOT NULL CHECK (winner_number > 0),
  entropy_hex text NOT NULL CHECK (entropy_hex ~ '^[0-9a-f]{8}$'),
  algorithm text NOT NULL DEFAULT 'pgcrypto_uint32_rejection_v1' CHECK (algorithm = 'pgcrypto_uint32_rejection_v1'),
  started_by text NOT NULL REFERENCES public.admin_users(user_id),
  started_at timestamptz NOT NULL DEFAULT now(),
  confirmed_by text REFERENCES public.admin_users(user_id),
  confirmed_at timestamptz,
  CHECK (winner_number = ANY (eligible_numbers)),
  CHECK ((status='started' AND confirmed_by IS NULL AND confirmed_at IS NULL)
      OR (status='confirmed' AND confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL))
);

REVOKE ALL ON public.raffle_live_draws FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.confirm_cadb_live_draw(p_raffle_id uuid, p_actor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
 r public.raffles%ROWTYPE;
 d public.raffle_live_draws%ROWTYPE;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN
  RAISE EXCEPTION 'Administrador no autorizado';
 END IF;
 SELECT * INTO r FROM public.raffles WHERE id=p_raffle_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Rifa inexistente'; END IF;
 SELECT * INTO d FROM public.raffle_live_draws WHERE raffle_id=p_raffle_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Todavía no se inició el sorteo'; END IF;
 IF d.status <> 'started' THEN RAISE EXCEPTION 'El resultado ya fue confirmado y no puede volver a publicarse'; END IF;
 UPDATE public.raffle_live_draws
 SET status='confirmed',confirmed_by=p_actor,confirmed_at=now()
 WHERE raffle_id=p_raffle_id
 RETURNING * INTO d;
 INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
 VALUES(p_actor,'live_draw_confirmed',p_raffle_id,
   jsonb_build_object('winning_ticket',d.winner_number,'eligible_count',array_length(d.eligible_numbers,1)));
 RETURN jsonb_build_object('status',d.status,'winner_number',d.winner_number,
   'confirmed_at',d.confirmed_at,'eligible_count',array_length(d.eligible_numbers,1));
END; $function$;

CREATE OR REPLACE FUNCTION public.guard_drawn_raffle()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF EXISTS (SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=OLD.id) AND
  (NEW.status IS DISTINCT FROM OLD.status OR NEW.draw_at IS DISTINCT FROM OLD.draw_at
   OR NEW.permit_ref IS DISTINCT FROM OLD.permit_ref
   OR NEW.digital_draw_approval_ref IS DISTINCT FROM OLD.digital_draw_approval_ref
   OR NEW.ticket_count IS DISTINCT FROM OLD.ticket_count)
 THEN RAISE EXCEPTION 'La rifa sorteada no puede reabrirse ni cambiar sus condiciones'; END IF;
 IF NEW.status='published' AND OLD.status IS DISTINCT FROM 'published' AND
   nullif(trim(coalesce(NEW.digital_draw_approval_ref,'')),'') IS NULL THEN
   RAISE EXCEPTION 'Falta autorización expresa del IPRA para la modalidad de sorteo digital';
 END IF;
 RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.guard_live_draw_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Un sorteo iniciado no puede eliminarse'; END IF;
 IF OLD.status='confirmed' OR NEW.status<>'confirmed'
    OR NEW.raffle_id IS DISTINCT FROM OLD.raffle_id
    OR NEW.winner_number IS DISTINCT FROM OLD.winner_number
    OR NEW.eligible_numbers IS DISTINCT FROM OLD.eligible_numbers
    OR NEW.entropy_hex IS DISTINCT FROM OLD.entropy_hex
    OR NEW.algorithm IS DISTINCT FROM OLD.algorithm
    OR NEW.started_by IS DISTINCT FROM OLD.started_by
    OR NEW.started_at IS DISTINCT FROM OLD.started_at
    OR NEW.confirmed_by IS NULL OR NEW.confirmed_at IS NULL
 THEN RAISE EXCEPTION 'El sorteo es inmutable. Solo puede confirmarse una vez'; END IF;
 RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.guard_live_drawn_tickets()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF EXISTS(SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=OLD.raffle_id) THEN
   RAISE EXCEPTION 'No pueden modificarse números después de iniciar el sorteo';
 END IF;
 RETURN COALESCE(NEW,OLD);
END; $function$;

CREATE OR REPLACE FUNCTION public.start_cadb_live_draw(p_raffle_id uuid, p_actor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
 r public.raffles%ROWTYPE;
 candidates integer[];
 n integer;
 b bytea;
 draw_rand bigint;
 lim bigint;
 picked integer;
 inserted public.raffle_live_draws%ROWTYPE;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN RAISE EXCEPTION 'Administrador no autorizado'; END IF;
 SELECT * INTO r FROM public.raffles WHERE id=p_raffle_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Rifa inexistente'; END IF;
 IF EXISTS (SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=p_raffle_id) THEN
  RAISE EXCEPTION 'El sorteo ya se inició y no puede realizarse nuevamente';
 END IF;
 IF EXISTS (SELECT 1 FROM public.raffle_draws WHERE raffle_id=p_raffle_id) THEN
  RAISE EXCEPTION 'La rifa ya tiene otro método de sorteo configurado. Requiere revisión';
 END IF;
 IF r.status <> 'closed' THEN RAISE EXCEPTION 'Cerrá las ventas antes de iniciar el sorteo'; END IF;
 IF r.draw_at IS NULL OR now() < r.draw_at THEN RAISE EXCEPTION 'Aún no llegó la fecha y hora del sorteo'; END IF;
 IF nullif(trim(coalesce(r.permit_ref,'')),'') IS NULL THEN RAISE EXCEPTION 'Falta la autorización de la rifa'; END IF;
 IF nullif(trim(coalesce(r.digital_draw_approval_ref,'')),'') IS NULL THEN
  RAISE EXCEPTION 'Falta la autorización expresa del IPRA para el sorteo digital';
 END IF;
 IF EXISTS(SELECT 1 FROM public.reservations WHERE raffle_id=p_raffle_id AND status='pending') THEN
  RAISE EXCEPTION 'Todavía hay reservas pendientes de confirmar o rechazar';
 END IF;
 SELECT array_agg(number ORDER BY number) INTO candidates
   FROM public.tickets WHERE raffle_id=p_raffle_id AND status='sold';
 n := coalesce(array_length(candidates,1),0);
 IF n < 1 THEN RAISE EXCEPTION 'No hay números vendidos para sortear'; END IF;
 lim := (4294967296::bigint/n)*n;
 LOOP
   b := gen_random_bytes(4);
   draw_rand := get_byte(b,0)::bigint*16777216 + get_byte(b,1)::bigint*65536
              + get_byte(b,2)::bigint*256 + get_byte(b,3)::bigint;
   EXIT WHEN draw_rand < lim;
 END LOOP;
 picked := candidates[(draw_rand % n)::integer+1];
 INSERT INTO public.raffle_live_draws
  (raffle_id,status,eligible_numbers,winner_number,entropy_hex,started_by)
 VALUES (p_raffle_id,'started',candidates,picked,encode(b,'hex'),p_actor)
 RETURNING * INTO inserted;
 INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
 VALUES(p_actor,'live_draw_started',p_raffle_id,
    jsonb_build_object('eligible_count',n,'entropy_sha256',encode(digest(b,'sha256'),'hex'),'algorithm',inserted.algorithm));
 RETURN jsonb_build_object('status','started','eligible_numbers',candidates,
   'started_at',inserted.started_at,'eligible_count',n);
END; $function$;

DO $migrate$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='t_guard_drawn_raffle' AND NOT tgisinternal) THEN
  CREATE TRIGGER t_guard_drawn_raffle BEFORE UPDATE ON public.raffles FOR EACH ROW EXECUTE FUNCTION public.guard_drawn_raffle();
END IF; END $migrate$;

DO $migrate$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='t_guard_live_draw_immutable' AND NOT tgisinternal) THEN
  CREATE TRIGGER t_guard_live_draw_immutable BEFORE DELETE OR UPDATE ON public.raffle_live_draws FOR EACH ROW EXECUTE FUNCTION public.guard_live_draw_immutable();
END IF; END $migrate$;

DO $migrate$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='t_guard_live_drawn_tickets' AND NOT tgisinternal) THEN
  CREATE TRIGGER t_guard_live_drawn_tickets BEFORE DELETE OR UPDATE ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.guard_live_drawn_tickets();
END IF; END $migrate$;

REVOKE ALL ON FUNCTION public.start_cadb_live_draw(uuid,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.confirm_cadb_live_draw(uuid,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.guard_live_draw_immutable() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.guard_drawn_raffle() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.guard_live_drawn_tickets() FROM PUBLIC;

