CREATE OR REPLACE FUNCTION public.guard_live_draw_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF TG_OP='DELETE' THEN
 IF EXISTS (SELECT 1 FROM public.raffles WHERE id=OLD.raffle_id AND is_test) THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'Un sorteo iniciado no puede eliminarse'; END IF;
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
END; $function$
;
CREATE OR REPLACE FUNCTION public.delete_cadb_raffle(p_raffle_id uuid, p_actor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r public.raffles%ROWTYPE;
  receipt_keys jsonb;
  reservation_ids uuid[];
  deleted_reservations integer;
  deleted_tickets integer;
  picture_url text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = p_actor) THEN
    RAISE EXCEPTION 'Administrador no autorizado';
  END IF;

  SELECT * INTO r FROM public.raffles WHERE id = p_raffle_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'La rifa ya no existe'; END IF;

  IF NOT r.is_test AND (EXISTS (SELECT 1 FROM public.raffle_live_draws WHERE raffle_id = p_raffle_id) OR
     EXISTS (SELECT 1 FROM public.raffle_draws WHERE raffle_id = p_raffle_id AND status = 'verified')) THEN
    RAISE EXCEPTION 'No se puede eliminar una rifa con sorteo iniciado o resultado verificado';
  END IF;

  SELECT COALESCE(jsonb_agg(DISTINCT receipt_path) FILTER (WHERE receipt_path IS NOT NULL AND receipt_path <> ''), '[]'::jsonb),
         COALESCE(array_agg(id), ARRAY[]::uuid[])
    INTO receipt_keys, reservation_ids
    FROM public.reservations WHERE raffle_id = p_raffle_id;

  SELECT count(*) INTO deleted_reservations FROM public.reservations WHERE raffle_id = p_raffle_id;
  SELECT count(*) INTO deleted_tickets FROM public.tickets WHERE raffle_id = p_raffle_id;

  -- FK con RESTRICT y dependencias de reservas: eliminar tickets primero.
  IF r.is_test THEN DELETE FROM public.raffle_live_draws WHERE raffle_id = p_raffle_id; END IF;
  DELETE FROM public.raffle_draws WHERE raffle_id = p_raffle_id;
  DELETE FROM public.raffle_prizes WHERE raffle_id = p_raffle_id;
  DELETE FROM public.tickets WHERE raffle_id = p_raffle_id;
  DELETE FROM public.reservations WHERE raffle_id = p_raffle_id;
  -- Limpiar historiales vinculados a la campaña y a sus reservas.
  DELETE FROM public.audit_log WHERE entity_id = p_raffle_id OR entity_id = ANY(reservation_ids);
  picture_url := r.image_url;
  DELETE FROM public.raffles WHERE id = p_raffle_id;

  -- Registro mínimo no reversible de quién ejecutó la operación.
  INSERT INTO public.audit_log(actor_id, action, entity_id, metadata)
  VALUES (p_actor, 'raffle_deleted', p_raffle_id,
          jsonb_build_object('deleted_reservations', deleted_reservations,
                             'deleted_tickets', deleted_tickets));

  RETURN jsonb_build_object('deleted', true, 'receipts', receipt_keys,
                             'image_url', picture_url,
                             'reservations', deleted_reservations,
                             'tickets', deleted_tickets);
END;
$function$
;
REVOKE ALL ON FUNCTION public.delete_cadb_raffle(uuid,text) FROM PUBLIC;
