-- Optional prize photos and atomic draft creation. Existing rows remain unchanged.
BEGIN;
ALTER TABLE public.raffle_prizes ADD COLUMN IF NOT EXISTS image_url text;

CREATE OR REPLACE FUNCTION public.save_cadb_raffle_prizes(p_raffle_id uuid, p_actor text, p_prizes jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
      OR (nullif(item.value->>'image_url','') IS NOT NULL AND (length(item.value->>'image_url')>1200 OR item.value->>'image_url' !~ '^https://[^/?#]+/portadas-rifas/prize-[0-9a-f-]{36}[.]webp
    THEN RAISE EXCEPTION 'Datos inválidos en el premio %',item.ordinality; END IF;
  END LOOP;
  DELETE FROM public.raffle_prizes WHERE raffle_id=p_raffle_id;
  INSERT INTO public.raffle_prizes(raffle_id,ordinal,title,description,image_url)
   SELECT p_raffle_id,ordinality::integer,trim(value->>'title'),trim(coalesce(value->>'description','')),nullif(value->>'image_url','')
   FROM jsonb_array_elements(p_prizes) WITH ORDINALITY;
  UPDATE public.raffles SET prize=trim(p_prizes->0->>'title') WHERE id=p_raffle_id;
  INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
   VALUES(p_actor,'raffle_prizes_saved',p_raffle_id,jsonb_build_object('prize_count',count_prizes));
  RETURN count_prizes;
 END; $function$))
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
 END; $function$;

CREATE OR REPLACE FUNCTION public.cadb_guard_prize_mutations()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
       OR NEW.image_url IS DISTINCT FROM OLD.image_url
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
 END; $function$;

CREATE OR REPLACE FUNCTION public.create_cadb_draw_with_prizes(p_actor text,p_raffle jsonb,p_prizes jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp' AS $function$
DECLARE r public.raffles%ROWTYPE;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN RAISE EXCEPTION 'Administrador no autorizado'; END IF;
 IF p_raffle->>'mode' IS DISTINCT FROM 'draw' THEN RAISE EXCEPTION 'Modalidad inválida'; END IF;
 INSERT INTO public.raffles(slug,title,summary,description,prize,mode,is_test,pickup_details,price_cents,ticket_count,draw_at,image_url,permit_ref,digital_draw_approval_ref,terms,status)
 VALUES(p_raffle->>'slug',p_raffle->>'title',p_raffle->>'summary',p_raffle->>'description',p_raffle->>'prize','draw',coalesce((p_raffle->>'is_test')::boolean,false),'',(p_raffle->>'price_cents')::bigint,(p_raffle->>'ticket_count')::integer,(p_raffle->>'draw_at')::timestamptz,nullif(p_raffle->>'image_url',''),p_raffle->>'permit_ref',coalesce(p_raffle->>'digital_draw_approval_ref',''),coalesce(p_raffle->>'terms',''),'draft')
 RETURNING * INTO r;
 PERFORM public.save_cadb_raffle_prizes(r.id,p_actor,p_prizes);
 INSERT INTO public.audit_log(actor_id,action,entity_id,metadata) VALUES(p_actor,'raffle_create',r.id,jsonb_build_object('slug',r.slug));
 RETURN jsonb_build_object('id',r.id,'slug',r.slug);
END; $function$;

REVOKE ALL ON FUNCTION public.create_cadb_draw_with_prizes(text,jsonb,jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.save_cadb_raffle_prizes(uuid,text,jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.cadb_guard_prize_mutations() FROM PUBLIC;
COMMIT;
