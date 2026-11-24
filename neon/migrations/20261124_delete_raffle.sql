-- Eliminar de forma transaccional una rifa todavía no sorteada y sus registros.
-- No ejecutar para rifas con sorteos iniciados o resultados verificados.
CREATE OR REPLACE FUNCTION public.delete_cadb_raffle(p_raffle_id uuid, p_actor text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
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

  IF EXISTS (SELECT 1 FROM public.raffle_live_draws WHERE raffle_id = p_raffle_id) OR
     EXISTS (SELECT 1 FROM public.raffle_draws WHERE raffle_id = p_raffle_id AND status = 'verified') THEN
    RAISE EXCEPTION 'No se puede eliminar una rifa con sorteo iniciado o resultado verificado';
  END IF;

  SELECT COALESCE(jsonb_agg(DISTINCT receipt_path) FILTER (WHERE receipt_path IS NOT NULL AND receipt_path <> ''), '[]'::jsonb),
         COALESCE(array_agg(id), ARRAY[]::uuid[])
    INTO receipt_keys, reservation_ids
    FROM public.reservations WHERE raffle_id = p_raffle_id;

  SELECT count(*) INTO deleted_reservations FROM public.reservations WHERE raffle_id = p_raffle_id;
  SELECT count(*) INTO deleted_tickets FROM public.tickets WHERE raffle_id = p_raffle_id;

  -- FK con RESTRICT y dependencias de reservas: eliminar tickets primero.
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
$$;
REVOKE ALL ON FUNCTION public.delete_cadb_raffle(uuid,text) FROM PUBLIC;
