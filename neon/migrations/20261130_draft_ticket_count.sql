BEGIN;
CREATE OR REPLACE FUNCTION public.raffle_before_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_cbu text;
BEGIN
 IF NEW.mode IS DISTINCT FROM OLD.mode THEN
   RAISE EXCEPTION 'La modalidad queda fija al crear la campaña';
 END IF;
 IF NEW.price_cents <> OLD.price_cents AND EXISTS(
   SELECT 1 FROM public.reservations WHERE raffle_id=OLD.id
 ) THEN RAISE EXCEPTION 'No se puede modificar el precio si ya hubo reservas'; END IF;
 IF NEW.status='published' THEN
   IF NEW.mode='draw' AND nullif(trim(coalesce(NEW.permit_ref,'')),'') IS NULL THEN
     RAISE EXCEPTION 'Falta autorización / referencia legal para publicar';
   END IF;
   IF NEW.mode='sale' AND length(trim(coalesce(NEW.pickup_details,'')))<10 THEN
     RAISE EXCEPTION 'Completá la dirección, horario e instrucciones para retirar los productos';
   END IF;
   SELECT cbu INTO v_cbu FROM public.club_settings WHERE id=1;
   IF v_cbu IS NULL OR v_cbu !~ '^[0-9]{22}$' THEN
     RAISE EXCEPTION 'Falta configurar el CBU del Club';
   END IF;
 END IF;
 NEW.updated_at:=now();
 RETURN NEW;
END; $function$
;
CREATE OR REPLACE FUNCTION public.cadb_resize_draft_tickets() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp' AS $fn$
BEGIN
 IF NEW.ticket_count IS NOT DISTINCT FROM OLD.ticket_count THEN RETURN NEW; END IF;
 IF OLD.status <> 'draft' OR NEW.status <> 'draft' OR OLD.prizes_locked OR EXISTS (SELECT 1 FROM public.audit_log WHERE entity_id=OLD.id AND action='raffle_publish') OR EXISTS (SELECT 1 FROM public.reservations WHERE raffle_id=OLD.id) OR EXISTS (SELECT 1 FROM public.tickets WHERE raffle_id=OLD.id AND status <> 'available') OR EXISTS (SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=OLD.id) THEN RAISE EXCEPTION 'Solo se puede cambiar la cantidad en borradores nunca publicados y sin reservas'; END IF;
 IF NEW.ticket_count NOT BETWEEN 1 AND 5000 OR (NEW.mode='draw' AND NEW.ticket_count<10) THEN RAISE EXCEPTION 'Cantidad fuera del rango permitido'; END IF;
 IF NEW.ticket_count < (SELECT count(*) FROM public.raffle_prizes WHERE raffle_id=OLD.id) THEN RAISE EXCEPTION 'La cantidad no puede ser menor que los premios'; END IF;
 DELETE FROM public.tickets WHERE raffle_id=OLD.id AND number>NEW.ticket_count AND status='available';
 INSERT INTO public.tickets(raffle_id,number) SELECT OLD.id,n FROM generate_series(1,NEW.ticket_count) n ON CONFLICT (raffle_id,number) DO NOTHING;
 RETURN NEW;
END; $fn$;
CREATE TRIGGER t_cadb_resize_draft_tickets BEFORE UPDATE OF ticket_count ON public.raffles FOR EACH ROW EXECUTE FUNCTION public.cadb_resize_draft_tickets();
COMMIT;
