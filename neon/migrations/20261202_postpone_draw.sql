CREATE OR REPLACE FUNCTION public.cadb_postpone_draw(p_id uuid,p_expected timestamptz,p_new timestamptz,p_actor text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $fn$
DECLARE r public.raffles%ROWTYPE;
BEGIN
 SELECT * INTO r FROM public.raffles WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.mode<>'draw' OR r.status<>'published' OR r.draw_at IS NULL OR EXISTS(SELECT 1 FROM public.raffle_live_draws WHERE raffle_id=p_id) THEN RAISE EXCEPTION 'El bono no admite prórrogas'; END IF;
 IF r.draw_at IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'La fecha cambió; actualizá la página'; END IF;
 IF p_new IS NULL OR p_new<=r.draw_at OR p_new<=now() THEN RAISE EXCEPTION 'Elegí una fecha posterior a la vigente y al momento actual'; END IF;
 UPDATE public.raffles SET draw_at=p_new WHERE id=p_id;
 INSERT INTO public.audit_log(actor_id,action,entity_id,metadata) VALUES(p_actor,'raffle_postpone',p_id,jsonb_build_object('previous_draw_at',r.draw_at,'new_draw_at',p_new));
 RETURN jsonb_build_object('id',p_id,'draw_at',p_new);
END;$fn$;
CREATE OR REPLACE FUNCTION public.cadb_guard_draw_date() RETURNS trigger LANGUAGE plpgsql AS $fn$ BEGIN IF OLD.mode='draw' AND OLD.status<>'draft' AND NEW.draw_at IS DISTINCT FROM OLD.draw_at AND (OLD.status<>'published' OR NEW.status<>'published' OR NEW.draw_at IS NULL OR OLD.draw_at IS NULL OR NEW.draw_at<=OLD.draw_at OR NEW.draw_at<=now()) THEN RAISE EXCEPTION 'Solo se permite prorrogar un sorteo publicado'; END IF; RETURN NEW; END; $fn$;
CREATE TRIGGER t_cadb_guard_draw_date BEFORE UPDATE OF draw_at ON public.raffles FOR EACH ROW EXECUTE FUNCTION public.cadb_guard_draw_date();
REVOKE EXECUTE ON FUNCTION public.cadb_postpone_draw(uuid,timestamptz,timestamptz,text) FROM PUBLIC