-- CADB | Confirmación parcial por números sin liberar ni vender de más.
-- Cada confirmación parcial crea una operación confirmada hija de la reserva original.
-- La reserva original y su enlace privado conservan exclusivamente los números pendientes.
-- Todo corre en una única transacción PostgreSQL y bajo bloqueo de la reserva padre.

ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS parent_reservation_id uuid
  REFERENCES public.reservations(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS reservations_parent_idx
  ON public.reservations(parent_reservation_id);

CREATE OR REPLACE FUNCTION public.confirm_cadb_reservation_numbers(
 p_reservation_id uuid, p_numbers integer[], p_payment_reference text, p_actor text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
 v_res public.reservations%ROWTYPE;
 v_selected integer[];
 v_remaining integer[];
 v_count integer;
 v_total integer;
 v_unit bigint;
 v_child uuid;
 v_affected integer;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN
   RAISE EXCEPTION 'Administrador no autorizado';
 END IF;
 SELECT * INTO v_res FROM public.reservations WHERE id=p_reservation_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Reserva inexistente'; END IF;
 IF v_res.status <> 'pending' THEN RAISE EXCEPTION 'La reserva ya fue resuelta'; END IF;
 IF v_res.parent_reservation_id IS NOT NULL THEN RAISE EXCEPTION 'Operación derivada no admite subdivisión'; END IF;
 IF length(trim(coalesce(p_payment_reference,''))) < 4 THEN
   RAISE EXCEPTION 'Ingresá una referencia bancaria verificada';
 END IF;
 v_total:=cardinality(v_res.numbers);
 v_count:=coalesce(cardinality(p_numbers),0);
 IF v_count<1 OR v_count>=v_total THEN
   RAISE EXCEPTION 'Para confirmar parcialmente, elegí al menos un número y dejá alguno pendiente';
 END IF;
 SELECT array_agg(DISTINCT n ORDER BY n) INTO v_selected FROM unnest(p_numbers) AS n;
 IF cardinality(v_selected) <> v_count THEN RAISE EXCEPTION 'Hay números repetidos'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(v_selected) AS n WHERE NOT (n=ANY(v_res.numbers))) THEN
   RAISE EXCEPTION 'Los números seleccionados no pertenecen a esta reserva';
 END IF;
 IF v_res.amount_cents % v_total <> 0 THEN
   RAISE EXCEPTION 'El importe original no se puede dividir exactamente';
 END IF;
 v_unit:=v_res.amount_cents/v_total;
 SELECT array_agg(n ORDER BY n) INTO v_remaining
 FROM unnest(v_res.numbers) AS n WHERE NOT (n=ANY(v_selected));

 -- El identificador hijo es interno: el comprador conserva su vínculo privado original.
 -- Nuevo token hash aleatorio, nunca expuesto, para conservar unicidad del esquema.
 INSERT INTO public.reservations(
   raffle_id,buyer_name,buyer_email,buyer_phone,numbers,amount_cents,
   token_hash,status,bank_snapshot,payment_reference,
   parent_reservation_id,created_at,confirmed_at,reviewed_at,reviewed_by
 ) VALUES(
   v_res.raffle_id,v_res.buyer_name,v_res.buyer_email,v_res.buyer_phone,
   v_selected,v_unit*v_count,
   encode(digest(gen_random_bytes(32),'sha256'),'hex'),
   'confirmed',v_res.bank_snapshot,trim(p_payment_reference),
   v_res.id,v_res.created_at,now(),now(),p_actor
 ) RETURNING id INTO v_child;

 UPDATE public.tickets SET status='sold',reservation_id=v_child
 WHERE raffle_id=v_res.raffle_id AND reservation_id=v_res.id
   AND status='reserved' AND number=ANY(v_selected);
 GET DIAGNOSTICS v_affected=ROW_COUNT;
 IF v_affected<>v_count THEN
   RAISE EXCEPTION 'Inconsistencia: los números no están reservados por esta compra';
 END IF;

 UPDATE public.reservations
 SET numbers=v_remaining, amount_cents=v_unit*cardinality(v_remaining)
 WHERE id=v_res.id;

 INSERT INTO public.audit_log(actor_id,action,entity_id,metadata)
 VALUES(p_actor,'reservation_partial_confirm',v_res.id,
  jsonb_build_object('confirmed_reservation_id',v_child,'confirmed_numbers',v_selected,
    'pending_numbers',v_remaining,'bank_reference',trim(p_payment_reference),
    'confirmed_amount_cents',v_unit*v_count));

 RETURN jsonb_build_object(
   'confirmed_reservation_id',v_child,'confirmed_numbers',v_selected,
   'pending_numbers',v_remaining,'confirmed_amount_cents',v_unit*v_count,
   'pending_amount_cents',v_unit*cardinality(v_remaining)
 );
END; $function$;

REVOKE ALL ON FUNCTION public.confirm_cadb_reservation_numbers(uuid,integer[],text,text)
  FROM PUBLIC;

-- Las confirmaciones parciales no cuentan como compras nuevas en el límite anti-spam.
DO $migration$
DECLARE old_fn text;
BEGIN
 SELECT pg_get_functiondef('public.reserve_tickets(uuid,integer[],text,text,text,text)'::regprocedure)
 INTO old_fn;
 IF position('parent_reservation_id is null' IN old_fn)=0 THEN
   old_fn:=replace(old_fn,
     'and created_at > now() - interval ''30 minutes''',
     'and parent_reservation_id is null and created_at > now() - interval ''30 minutes''');
   EXECUTE old_fn;
 END IF;
END; $migration$;


-- Permitir validar números de una reserva existente aun después del cierre de ventas.
-- No habilita nuevas reservas de compradores fuera del plazo.
CREATE OR REPLACE FUNCTION public.reject_late_raffle_reservations()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_cutoff timestamptz;
BEGIN
 IF NEW.parent_reservation_id IS NOT NULL AND NEW.status='confirmed' AND EXISTS(
   SELECT 1 FROM public.reservations parent
   WHERE parent.id=NEW.parent_reservation_id
     AND parent.raffle_id=NEW.raffle_id AND parent.status='pending'
 ) THEN RETURN NEW; END IF;
 SELECT draw_at INTO v_cutoff FROM public.raffles WHERE id=NEW.raffle_id;
 IF v_cutoff IS NOT NULL AND now()>=v_cutoff THEN
   RAISE EXCEPTION 'La reserva se cerró al llegar la fecha del sorteo';
 END IF;
 RETURN NEW;
END; $function$;
