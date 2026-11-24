-- CADB Rifas · sorteo de premios consecutivos, con ganadores únicos
-- Prepara premios, protege configuración y fija todos los ganadores una sola vez.
-- No ejecuta el sorteo ni modifica tickets, reservas o ganadores existentes.

ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS prizes_locked boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.raffle_prizes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 raffle_id uuid NOT NULL REFERENCES public.raffles(id) ON DELETE RESTRICT,
 ordinal integer NOT NULL CHECK(ordinal BETWEEN 1 AND 50),
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 2 AND 160),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=1200),
 winner_number integer CHECK(winner_number>0),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','revealed','confirmed')),
 revealed_at timestamptz,
 confirmed_by text REFERENCES public.admin_users(user_id),
 confirmed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(raffle_id,ordinal),
 UNIQUE(raffle_id,winner_number),
 CHECK(
  (status='pending' AND revealed_at IS NULL AND confirmed_by IS NULL AND confirmed_at IS NULL)
  OR (status='revealed' AND revealed_at IS NOT NULL AND confirmed_by IS NULL AND confirmed_at IS NULL)
  OR (status='confirmed' AND revealed_at IS NOT NULL AND confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL)
 )
);

REVOKE ALL ON public.raffle_prizes FROM PUBLIC;

INSERT INTO public.raffle_prizes(raffle_id,ordinal,title)
 SELECT r.id,1,r.prize FROM public.raffles r
 WHERE length(trim(r.prize))>=2 AND NOT EXISTS (SELECT 1 FROM public.raffle_prizes p WHERE p.raffle_id=r.id);

CREATE OR REPLACE FUNCTION public.cadb_default_prize()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 BEGIN
  INSERT INTO public.raffle_prizes(raffle_id,ordinal,title) VALUES(NEW.id,1,NEW.prize);
  RETURN NEW;
 END; $$;

DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='t_cadb_default_prize' AND NOT tgisinternal) THEN
 CREATE TRIGGER t_cadb_default_prize AFTER INSERT ON public.raffles FOR EACH ROW EXECUTE FUNCTION public.cadb_default_prize();
 END IF; END $$;

CREATE OR REPLACE FUNCTION public.cadb_freeze_prizes_on_publish()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 BEGIN
  IF NEW.status='published' AND OLD.status IS DISTINCT FROM 'published' THEN
    IF NOT EXISTS(SELECT 1 FROM public.raffle_prizes WHERE raffle_id=OLD.id) THEN
      RAISE EXCEPTION 'No hay premios configurados para esta rifa';
    END IF;
    NEW.prizes_locked:=true;
  END IF;
  RETURN NEW;
 END; $$;

DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='t_cadb_freeze_prizes' AND NOT tgisinternal) THEN
 CREATE TRIGGER t_cadb_freeze_prizes BEFORE UPDATE ON public.raffles FOR EACH ROW EXECUTE FUNCTION public.cadb_freeze_prizes_on_publish();
 END IF; END $$;

CREATE OR REPLACE FUNCTION public.cadb_guard_prize_mutations()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 DECLARE ref_id uuid; op text;
 BEGIN
  ref_id:=CASE WHEN TG_OP='INSERT' THEN NEW.raffle_id ELSE OLD.raffle_id END;
  IF EXISTS(SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=ref_id) THEN
    IF TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'Premios bloqueados: sorteo iniciado'; END IF;
    op:=coalesce(current_setting('cadb.prize_transition',true),'');
    IF NEW.raffle_id IS DISTINCT FROM OLD.raffle_id
       OR NEW.ordinal IS DISTINCT FROM OLD.ordinal
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.winner_number IS DISTINCT FROM OLD.winner_number
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN RAISE EXCEPTION 'El ganador y los datos del premio son inmutables'; END IF;
    IF op='reveal' AND OLD.status='pending' AND NEW.status='revealed'
        AND NEW.revealed_at IS NOT NULL AND NEW.confirmed_at IS NULL AND NEW.confirmed_by IS NULL
    THEN RETURN NEW; END IF;
    IF op='confirm' AND OLD.status='revealed' AND NEW.status='confirmed'
        AND NEW.revealed_at IS NOT DISTINCT FROM OLD.revealed_at
        AND NEW.confirmed_at IS NOT NULL AND NEW.confirmed_by IS NOT NULL
    THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Solo se permite revelar y confirmar cada premio una sola vez';
  END IF;
  RETURN COALESCE(NEW,OLD);
 END; $$;

DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='t_cadb_guard_prize_mutations' AND NOT tgisinternal) THEN
 CREATE TRIGGER t_cadb_guard_prize_mutations BEFORE INSERT OR UPDATE OR DELETE ON public.raffle_prizes FOR EACH ROW EXECUTE FUNCTION public.cadb_guard_prize_mutations();
 END IF; END $$;

CREATE OR REPLACE FUNCTION public.save_cadb_raffle_prizes(p_raffle_id uuid,p_actor text,p_prizes jsonb)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 DECLARE r public.raffles%ROWTYPE; item record; count_prizes integer;
 BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN RAISE EXCEPTION 'Administrador no autorizado'; END IF;
  SELECT * INTO r FROM public.raffles WHERE id=p_raffle_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rifa inexistente'; END IF;
  IF r.status<>'draft' OR r.prizes_locked THEN RAISE EXCEPTION 'Los premios solo se editan antes de publicar por primera vez'; END IF;
  IF EXISTS(SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=p_raffle_id) THEN RAISE EXCEPTION 'Rifa sorteada'; END IF;
  IF EXISTS(SELECT 1 FROM public.reservations WHERE raffle_id=p_raffle_id) THEN RAISE EXCEPTION 'La rifa ya registra reservas'; END IF;
  IF p_prizes IS NULL OR jsonb_typeof(p_prizes)<>'array' THEN RAISE EXCEPTION 'Lista de premios inválida'; END IF;
  count_prizes:=jsonb_array_length(p_prizes);
  IF count_prizes<1 OR count_prizes>50 OR count_prizes>r.ticket_count THEN
    RAISE EXCEPTION 'Ingresá entre 1 y 50 premios, sin superar la cantidad de números';
  END IF;
  FOR item IN SELECT value,ordinality FROM jsonb_array_elements(p_prizes) WITH ORDINALITY LOOP
    IF jsonb_typeof(item.value)<>'object'
      OR length(trim(coalesce(item.value->>'title',''))) NOT BETWEEN 2 AND 160
      OR length(coalesce(item.value->>'description',''))>1200
    THEN RAISE EXCEPTION 'Datos inválidos en el premio %',item.ordinality; END IF;
  END LOOP;
  DELETE FROM public.raffle_prizes WHERE raffle_id=p_raffle_id;
  INSERT INTO public.raffle_prizes(raffle_id,ordinal,title,description)
   SELECT p_raffle_id,ordinality::integer,trim(value->>'title'),trim(coalesce(value->>'description',''))
   FROM jsonb_array_elements(p_prizes) WITH ORDINALITY;
  UPDATE public.raffles SET prize=trim(p_prizes->0->>'title') WHERE id=p_raffle_id;
  INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
   VALUES(p_actor,'raffle_prizes_saved',p_raffle_id,jsonb_build_object('prize_count',count_prizes));
  RETURN count_prizes;
 END; $$;

CREATE OR REPLACE FUNCTION public.start_cadb_multi_draw(p_raffle_id uuid,p_actor text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 DECLARE
  r public.raffles%ROWTYPE;
  eligible integer[];
  remaining integer[];
  amount integer;
  prize_count integer;
  prize record;
  b bytea;
  first_entropy bytea;
  u bigint;
  lim bigint;
  idx integer;
  selected integer;
  first_winner integer;
  started_at_value timestamptz;
 BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN RAISE EXCEPTION 'Administrador no autorizado'; END IF;
  SELECT * INTO r FROM public.raffles WHERE id=p_raffle_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rifa inexistente'; END IF;
  IF EXISTS(SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=p_raffle_id) THEN
   RAISE EXCEPTION 'La rifa ya tiene un sorteo iniciado: no puede repetirse'; END IF;
  IF EXISTS(SELECT 1 FROM public.raffle_draws WHERE raffle_id=p_raffle_id) THEN
   RAISE EXCEPTION 'La rifa tiene un método anterior configurado. Requiere revisión'; END IF;
  IF r.status<>'closed' THEN RAISE EXCEPTION 'Primero cerrá las ventas de la rifa'; END IF;
  IF r.draw_at IS NULL OR now()<r.draw_at THEN RAISE EXCEPTION 'Aún no llegó la fecha del sorteo'; END IF;
  IF nullif(trim(coalesce(r.permit_ref,'')),'') IS NULL THEN RAISE EXCEPTION 'Falta la autorización de la rifa'; END IF;
  IF nullif(trim(coalesce(r.digital_draw_approval_ref,'')),'') IS NULL THEN
    RAISE EXCEPTION 'Falta autorización expresa del IPRA para sorteo digital'; END IF;
  IF EXISTS(SELECT 1 FROM public.reservations WHERE raffle_id=p_raffle_id AND status='pending') THEN
   RAISE EXCEPTION 'Hay reservas pendientes de confirmar o rechazar'; END IF;
  SELECT array_agg(number ORDER BY number) INTO eligible FROM public.tickets
   WHERE raffle_id=p_raffle_id AND status='sold';
  amount:=coalesce(cardinality(eligible),0);
  SELECT count(*) INTO prize_count FROM public.raffle_prizes WHERE raffle_id=p_raffle_id;
  IF prize_count<1 THEN RAISE EXCEPTION 'No hay premios configurados'; END IF;
  IF amount<prize_count THEN RAISE EXCEPTION 'Hay menos números vendidos que premios. No se puede iniciar el sorteo'; END IF;
  IF EXISTS(SELECT 1 FROM public.raffle_prizes WHERE raffle_id=p_raffle_id
    AND (status<>'pending' OR winner_number IS NOT NULL)) THEN RAISE EXCEPTION 'Los premios ya tienen resultados'; END IF;
  remaining:=eligible;
  FOR prize IN SELECT id,ordinal FROM public.raffle_prizes WHERE raffle_id=p_raffle_id ORDER BY ordinal FOR UPDATE LOOP
   amount:=cardinality(remaining);
   lim:=(4294967296::bigint/amount)*amount;
   LOOP
    b:=gen_random_bytes(4);
    u:=get_byte(b,0)::bigint*16777216 + get_byte(b,1)::bigint*65536
        + get_byte(b,2)::bigint*256 + get_byte(b,3)::bigint;
    EXIT WHEN u<lim;
   END LOOP;
   idx:=(u%amount)::integer+1;
   selected:=remaining[idx];
   IF first_winner IS NULL THEN first_winner:=selected;first_entropy:=b;END IF;
   UPDATE public.raffle_prizes SET winner_number=selected WHERE id=prize.id;
   remaining:=array_remove(remaining,selected);
  END LOOP;
  INSERT INTO public.raffle_live_draws(raffle_id,status,eligible_numbers,winner_number,entropy_hex,started_by)
   VALUES (p_raffle_id,'started',eligible,first_winner,encode(first_entropy,'hex'),p_actor)
   RETURNING started_at INTO started_at_value;
  INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
   VALUES(p_actor,'multi_draw_started',p_raffle_id,
    jsonb_build_object('eligible_count',cardinality(eligible),'prize_count',prize_count,
      'algorithm','pgcrypto_uint32_rejection_v1','eligible_digest',
      encode(digest(array_to_string(eligible,','),'sha256'),'hex')));
  RETURN jsonb_build_object('status','started','eligible_numbers',eligible,
   'eligible_count',cardinality(eligible),'prize_count',prize_count,'started_at',started_at_value);
 END; $$;

CREATE OR REPLACE FUNCTION public.reveal_cadb_multi_prize(p_raffle_id uuid,p_actor text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 DECLARE d public.raffle_live_draws%ROWTYPE; prize public.raffle_prizes%ROWTYPE;
 BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN RAISE EXCEPTION 'Administrador no autorizado'; END IF;
  PERFORM 1 FROM public.raffles WHERE id=p_raffle_id FOR UPDATE;
  SELECT * INTO d FROM public.raffle_live_draws WHERE raffle_id=p_raffle_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Todavía no se inició el sorteo'; END IF;
  SELECT * INTO prize FROM public.raffle_prizes WHERE raffle_id=p_raffle_id AND status<>'confirmed'
   ORDER BY ordinal LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Todos los premios ya fueron confirmados'; END IF;
  IF prize.winner_number IS NULL THEN RAISE EXCEPTION 'No hay ganador guardado para este premio'; END IF;
  IF prize.status='pending' THEN
   PERFORM set_config('cadb.prize_transition','reveal',true);
   UPDATE public.raffle_prizes SET status='revealed',revealed_at=now()
    WHERE id=prize.id RETURNING * INTO prize;
   PERFORM set_config('cadb.prize_transition','',true);
   INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
    VALUES(p_actor,'multi_prize_revealed',p_raffle_id,
      jsonb_build_object('ordinal',prize.ordinal,'prize_id',prize.id,'winning_ticket',prize.winner_number));
  END IF;
  RETURN jsonb_build_object('ordinal',prize.ordinal,'status',prize.status,'winner_number',prize.winner_number);
 END; $$;

CREATE OR REPLACE FUNCTION public.confirm_cadb_multi_prize(p_raffle_id uuid,p_actor text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 DECLARE d public.raffle_live_draws%ROWTYPE;prize public.raffle_prizes%ROWTYPE;
   remaining_count integer;complete boolean:=false;
 BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN RAISE EXCEPTION 'Administrador no autorizado'; END IF;
  PERFORM 1 FROM public.raffles WHERE id=p_raffle_id FOR UPDATE;
  SELECT * INTO d FROM public.raffle_live_draws WHERE raffle_id=p_raffle_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sorteo no iniciado'; END IF;
  IF d.status='confirmed' THEN RAISE EXCEPTION 'El sorteo ya está finalizado'; END IF;
  SELECT * INTO prize FROM public.raffle_prizes WHERE raffle_id=p_raffle_id AND status<>'confirmed'
   ORDER BY ordinal LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No hay premios pendientes'; END IF;
  IF prize.status<>'revealed' THEN RAISE EXCEPTION 'Primero detené la animación y revelá el número'; END IF;
  PERFORM set_config('cadb.prize_transition','confirm',true);
  UPDATE public.raffle_prizes SET status='confirmed',confirmed_by=p_actor,confirmed_at=now()
   WHERE id=prize.id RETURNING * INTO prize;
  PERFORM set_config('cadb.prize_transition','',true);
  INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
   VALUES(p_actor,'multi_prize_confirmed',p_raffle_id,
    jsonb_build_object('ordinal',prize.ordinal,'prize_id',prize.id,'winning_ticket',prize.winner_number));
  SELECT count(*) INTO remaining_count FROM public.raffle_prizes
   WHERE raffle_id=p_raffle_id AND status<>'confirmed';
  IF remaining_count=0 THEN
   UPDATE public.raffle_live_draws SET status='confirmed',confirmed_by=p_actor,confirmed_at=now()
    WHERE raffle_id=p_raffle_id;
   INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
    VALUES(p_actor,'multi_draw_completed',p_raffle_id,
      jsonb_build_object('prize_count',prize.ordinal));
   complete:=true;
  END IF;
  RETURN jsonb_build_object('ordinal',prize.ordinal,'winner_number',prize.winner_number,
    'status',prize.status,'completed',complete,'confirmed_at',prize.confirmed_at);
 END; $$;

CREATE OR REPLACE FUNCTION public.start_cadb_live_draw(p_raffle_id uuid,p_actor text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 BEGIN RAISE EXCEPTION 'Método anterior deshabilitado. Utilizá el sorteo único multipremio';
 END; $$;

CREATE OR REPLACE FUNCTION public.confirm_cadb_live_draw(p_raffle_id uuid,p_actor text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 BEGIN RAISE EXCEPTION 'Método anterior deshabilitado. Utilizá la confirmación por premio';
 END; $$;

REVOKE ALL ON FUNCTION public.save_cadb_raffle_prizes(uuid,text,jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.start_cadb_multi_draw(uuid,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.reveal_cadb_multi_prize(uuid,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.confirm_cadb_multi_prize(uuid,text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.cadb_default_prize() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.cadb_freeze_prizes_on_publish() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.cadb_guard_prize_mutations() FROM PUBLIC;
