-- Archiving is separate from deletion. Keep immutable draw evidence and financial records.
ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS archived_at timestamptz;
CREATE OR REPLACE FUNCTION public.archive_cadb_raffle(p_raffle_id uuid,p_actor text,p_confirmation text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r public.raffles%ROWTYPE; old_url text; sold_count integer; revenue bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE user_id=p_actor) THEN RAISE EXCEPTION 'Administrador no autorizado'; END IF;
 SELECT * INTO r FROM public.raffles WHERE id=p_raffle_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Bono inexistente'; END IF;
 IF p_confirmation IS DISTINCT FROM r.title THEN RAISE EXCEPTION 'El nombre no coincide'; END IF;
 IF r.archived_at IS NOT NULL THEN
   SELECT metadata->>'image_url' INTO old_url FROM public.audit_log WHERE entity_id=r.id AND action='raffle_archived' ORDER BY created_at DESC LIMIT 1;
   RETURN jsonb_build_object('archived',true,'image_url',old_url);
 END IF;
 IF r.mode IS DISTINCT FROM 'draw' OR r.status<>'closed' OR NOT EXISTS(SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=r.id AND status='confirmed') THEN RAISE EXCEPTION 'Solo se puede archivar un sorteo cerrado y confirmado'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.raffle_prizes WHERE raffle_id=r.id) OR EXISTS(SELECT 1 FROM public.raffle_prizes WHERE raffle_id=r.id AND (status<>'confirmed' OR winner_number IS NULL)) THEN RAISE EXCEPTION 'Todavía hay premios sin confirmar'; END IF;
 IF EXISTS(SELECT 1 FROM public.reservations WHERE raffle_id=r.id AND status='pending') THEN RAISE EXCEPTION 'Hay reservas pendientes de resolver'; END IF;
 SELECT count(*) INTO sold_count FROM public.tickets WHERE raffle_id=r.id AND status='sold';
 SELECT coalesce(sum(amount_cents),0) INTO revenue FROM public.reservations WHERE raffle_id=r.id AND status='confirmed';
 old_url:=r.image_url;
 UPDATE public.raffles SET archived_at=now(),image_url=NULL WHERE id=r.id;
 INSERT INTO public.audit_log(actor_id,action,entity_id,metadata) VALUES(p_actor,'raffle_archived',r.id,jsonb_build_object('image_url',old_url,'sold_count',sold_count,'revenue_cents',revenue,'delivery_attested',true));
 RETURN jsonb_build_object('archived',true,'image_url',old_url);
END;
$$;
REVOKE ALL ON FUNCTION public.archive_cadb_raffle(uuid,text,text) FROM PUBLIC;
