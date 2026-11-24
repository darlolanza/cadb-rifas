-- Bloqueo de reservas después de la fecha/hora del sorteo, incluso ante llamadas SQL directas.
CREATE OR REPLACE FUNCTION public.reject_late_raffle_reservations()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_cutoff timestamptz;
BEGIN
  SELECT draw_at INTO v_cutoff FROM public.raffles WHERE id = new.raffle_id;
  IF v_cutoff IS NOT NULL AND now() >= v_cutoff THEN
    RAISE EXCEPTION 'La reserva se cerró al llegar la fecha del sorteo';
  END IF;
  RETURN new;
END; $$;
DROP TRIGGER IF EXISTS t_reject_late_reservations ON public.reservations;
CREATE TRIGGER t_reject_late_reservations BEFORE INSERT ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.reject_late_raffle_reservations();
REVOKE ALL ON FUNCTION public.reject_late_raffle_reservations() FROM PUBLIC;
