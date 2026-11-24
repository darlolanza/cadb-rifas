-- CADB: campañas de sorteo y ventas con número identificador de pedido.
-- No convierte ni modifica campañas existentes: mantienen modo 'draw'.
ALTER TABLE public.raffles
 ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'draw'
 CHECK (mode IN ('draw','sale'));
ALTER TABLE public.raffles
 ADD COLUMN IF NOT EXISTS pickup_details text NOT NULL DEFAULT '';

-- Las ventas requieren datos de retiro y una cuenta válida, pero nunca un
-- expediente de sorteo. En sorteos permanece el control regulatorio previo.
CREATE OR REPLACE FUNCTION public.raffle_before_update()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_cbu text;
BEGIN
 IF NEW.ticket_count <> OLD.ticket_count THEN
   RAISE EXCEPTION 'No se puede cambiar la cantidad de números de una campaña creada';
 END IF;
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
END; $function$;

-- Una venta no debe ingresar al sorteo, ni siquiera mediante una acción interna.
CREATE OR REPLACE FUNCTION public.cadb_block_draw_for_sales()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF EXISTS(SELECT 1 FROM public.raffles WHERE id=NEW.raffle_id AND mode='sale') THEN
   RAISE EXCEPTION 'Las campañas de venta no admiten sorteos';
 END IF;
 RETURN NEW;
END; $function$;
DROP TRIGGER IF EXISTS t_cadb_no_draw_for_sales ON public.raffle_live_draws;
CREATE TRIGGER t_cadb_no_draw_for_sales
 BEFORE INSERT OR UPDATE ON public.raffle_live_draws
 FOR EACH ROW EXECUTE FUNCTION public.cadb_block_draw_for_sales();
DROP TRIGGER IF EXISTS t_cadb_no_lottery_result_for_sales ON public.raffle_draws;
CREATE TRIGGER t_cadb_no_lottery_result_for_sales
 BEFORE INSERT OR UPDATE ON public.raffle_draws
 FOR EACH ROW EXECUTE FUNCTION public.cadb_block_draw_for_sales();


-- Las ventas no requieren catálogo de premios ni bloquean el nombre del producto.
CREATE OR REPLACE FUNCTION public.cadb_freeze_prizes_on_publish()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF NEW.status='published' AND OLD.status IS DISTINCT FROM 'published' THEN
   IF NEW.mode='draw' AND NOT EXISTS(
     SELECT 1 FROM public.raffle_prizes WHERE raffle_id=OLD.id
   ) THEN RAISE EXCEPTION 'No hay premios configurados para esta rifa'; END IF;
   NEW.prizes_locked:=(NEW.mode='draw');
 END IF;
 RETURN NEW;
END; $function$;


-- Stock comercial pequeño: admite desde una unidad; los sorteos mantienen
-- el mínimo de diez números definido originalmente.
ALTER TABLE public.raffles DROP CONSTRAINT IF EXISTS raffles_ticket_count_check;
ALTER TABLE public.raffles ADD CONSTRAINT raffles_ticket_count_check
 CHECK (ticket_count BETWEEN 1 AND 5000 AND (mode='sale' OR ticket_count>=10));
 THEN
     RAISE EXCEPTION 'Falta configurar el CBU del Club';
   END IF;
 END IF;
 NEW.updated_at:=now();
 RETURN NEW;
END; $function$;

-- Una venta no debe ingresar al sorteo, ni siquiera mediante una acción interna.
CREATE OR REPLACE FUNCTION public.cadb_block_draw_for_sales()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF EXISTS(SELECT 1 FROM public.raffles WHERE id=NEW.raffle_id AND mode='sale') THEN
   RAISE EXCEPTION 'Las campañas de venta no admiten sorteos';
 END IF;
 RETURN NEW;
END; $function$;
DROP TRIGGER IF EXISTS t_cadb_no_draw_for_sales ON public.raffle_live_draws;
CREATE TRIGGER t_cadb_no_draw_for_sales
 BEFORE INSERT OR UPDATE ON public.raffle_live_draws
 FOR EACH ROW EXECUTE FUNCTION public.cadb_block_draw_for_sales();
DROP TRIGGER IF EXISTS t_cadb_no_lottery_result_for_sales ON public.raffle_draws;
CREATE TRIGGER t_cadb_no_lottery_result_for_sales
 BEFORE INSERT OR UPDATE ON public.raffle_draws
 FOR EACH ROW EXECUTE FUNCTION public.cadb_block_draw_for_sales();


-- Las ventas no requieren catálogo de premios ni bloquean el nombre del producto.
CREATE OR REPLACE FUNCTION public.cadb_freeze_prizes_on_publish()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 IF NEW.status='published' AND OLD.status IS DISTINCT FROM 'published' THEN
   IF NEW.mode='draw' AND NOT EXISTS(
     SELECT 1 FROM public.raffle_prizes WHERE raffle_id=OLD.id
   ) THEN RAISE EXCEPTION 'No hay premios configurados para esta rifa'; END IF;
   NEW.prizes_locked:=(NEW.mode='draw');
 END IF;
 RETURN NEW;
END; $function$;


-- Stock comercial pequeño: admite desde una unidad; los sorteos mantienen
-- el mínimo de diez números definido originalmente.
ALTER TABLE public.raffles DROP CONSTRAINT IF EXISTS raffles_ticket_count_check;
ALTER TABLE public.raffles ADD CONSTRAINT raffles_ticket_count_check
 CHECK (ticket_count BETWEEN 1 AND 5000 AND (mode='sale' OR ticket_count>=10));
