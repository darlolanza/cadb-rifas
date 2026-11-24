-- Enlaces privados adicionales para reenviar la reserva por WhatsApp.
-- La clave original nunca se guarda en claro y continúa vigente.
CREATE TABLE IF NOT EXISTS public.reservation_access_links (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
 created_by text NOT NULL REFERENCES public.admin_users(user_id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reservation_access_links_reservation_idx
 ON public.reservation_access_links(reservation_id);
REVOKE ALL ON public.reservation_access_links FROM PUBLIC;
