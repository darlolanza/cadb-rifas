ALTER TABLE public.raffles ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.cadb_guard_test_mode() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$ BEGIN IF NEW.is_test IS DISTINCT FROM OLD.is_test THEN RAISE EXCEPTION 'El modo de prueba queda fijo al crear la campaña'; END IF; RETURN NEW; END; $$;
CREATE TRIGGER t_cadb_guard_test_mode BEFORE UPDATE ON public.raffles FOR EACH ROW EXECUTE FUNCTION public.cadb_guard_test_mode();
