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
