-- Separar la publicación de una rifa de la habilitación para ejecutar un sorteo digital.
-- Se conserva la protección de inmutabilidad cuando el sorteo ya fue iniciado.
-- La autorización general de comercialización sigue requerida por raffle_before_update().
-- Las funciones start_cadb_live_draw() / start_cadb_multi_draw() mantienen las validaciones
-- de los permisos, incluido el específico para sorteo digital.
CREATE OR REPLACE FUNCTION public.guard_drawn_raffle()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF EXISTS (SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=OLD.id) AND
  (NEW.status IS DISTINCT FROM OLD.status OR NEW.draw_at IS DISTINCT FROM OLD.draw_at
   OR NEW.permit_ref IS DISTINCT FROM OLD.permit_ref
   OR NEW.digital_draw_approval_ref IS DISTINCT FROM OLD.digital_draw_approval_ref
   OR NEW.ticket_count IS DISTINCT FROM OLD.ticket_count)
 THEN RAISE EXCEPTION 'La rifa sorteada no puede reabrirse ni cambiar sus condiciones'; END IF;
 RETURN NEW;
END; $function$;
