-- Test mode uses the same immutable draw engine; official draws require an audited declaration.
BEGIN;
CREATE OR REPLACE FUNCTION public.start_cadb_multi_draw(p_raffle_id uuid, p_actor text, p_authorization_confirmed boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  IF r.mode<>'draw' THEN RAISE EXCEPTION 'Las ventas de productos no se sortean'; END IF;
  IF r.status<>'closed' THEN RAISE EXCEPTION 'Primero cerrá las ventas de la rifa'; END IF;
  -- The stored campaign flag, never a client-supplied simulation flag, determines the mode.
  IF NOT r.is_test THEN
    IF r.draw_at IS NULL OR now()<r.draw_at THEN RAISE EXCEPTION 'Aún no llegó la fecha del sorteo'; END IF;
    IF p_authorization_confirmed IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'Confirmá que el Club cuenta con autorización vigente y expresa para esta modalidad digital';
    END IF;
  END IF;
  IF EXISTS(SELECT 1 FROM public.reservations WHERE raffle_id=p_raffle_id AND status='pending') THEN
   RAISE EXCEPTION 'Hay reservas pendientes de confirmar o rechazar'; END IF;
  IF EXISTS(SELECT 1 FROM public.tickets WHERE raffle_id=p_raffle_id AND status='reserved') THEN RAISE EXCEPTION 'Hay números reservados sin resolver'; END IF;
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
      'algorithm','pgcrypto_uint32_rejection_v1','simulation',r.is_test,
      'authorization_attested',CASE WHEN r.is_test THEN NULL ELSE p_authorization_confirmed END,'eligible_digest',
      encode(digest(array_to_string(eligible,','),'sha256'),'hex')));
  RETURN jsonb_build_object('status','started','eligible_numbers',eligible,
   'eligible_count',cardinality(eligible),'prize_count',prize_count,'simulation',r.is_test,'started_at',started_at_value);
 END; $function$;

CREATE OR REPLACE FUNCTION public.start_cadb_multi_draw(p_raffle_id uuid,p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp' AS $function$
BEGIN
 -- Old clients may still start a test; real draws require the new explicit confirmation.
 RETURN public.start_cadb_multi_draw(p_raffle_id,p_actor,false);
END; $function$;

REVOKE ALL ON FUNCTION public.start_cadb_multi_draw(uuid,text,boolean) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.start_cadb_multi_draw(uuid,text) FROM PUBLIC;
COMMIT;
