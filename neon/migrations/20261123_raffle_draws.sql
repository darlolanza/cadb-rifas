-- CADB Rifas - Sorteo y resultados. Aplicada en Neon production (2026-11-23).
-- No cambia ni elimina rifas, reservas ni tickets existentes.
CREATE TABLE IF NOT EXISTS public.raffle_draws (
  raffle_id uuid PRIMARY KEY REFERENCES public.raffles(id) ON DELETE RESTRICT,
  provider text NOT NULL DEFAULT 'Lotería de la Ciudad (LOTBA)',
  modality text NOT NULL DEFAULT 'Quiniela de la Ciudad - Nocturna',
  rule_code text NOT NULL DEFAULT 'lotba300_v1' CHECK (rule_code = 'lotba300_v1'),
  official_draw_id text NOT NULL DEFAULT '' CHECK (length(official_draw_id) <= 40),
  official_result_url text NOT NULL DEFAULT '' CHECK (length(official_result_url) <= 1200),
  extract_numbers text NOT NULL DEFAULT '',
  picked_position integer CHECK (picked_position between 1 and 20),
  picked_lottery_number text CHECK (picked_lottery_number ~ '^[0-9]{4}$'),
  winning_ticket integer CHECK (winning_ticket between 1 and 300),
  status text NOT NULL DEFAULT 'configured' CHECK (status in ('configured','verified')),
  verified_by text REFERENCES public.admin_users(user_id),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (status = 'configured' AND picked_position IS NULL AND picked_lottery_number IS NULL AND winning_ticket IS NULL AND verified_by IS NULL AND verified_at IS NULL)
    OR
    (status = 'verified' AND official_draw_id <> '' AND official_result_url <> '' AND picked_position IS NOT NULL AND picked_lottery_number IS NOT NULL AND winning_ticket IS NOT NULL AND verified_by IS NOT NULL AND verified_at IS NOT NULL)
  )
);
REVOKE ALL ON public.raffle_draws FROM PUBLIC;
