-- Keep the existing hashes and links untouched. Store only authenticated ciphertext.
CREATE TABLE IF NOT EXISTS public.reservation_private_tokens (
  reservation_id uuid PRIMARY KEY REFERENCES public.reservations(id) ON DELETE CASCADE,
  encrypted_token text NOT NULL CHECK (encrypted_token ~ '^v1:[a-f0-9]{24}:[a-f0-9]{128}:[a-f0-9]{32}$')
);
REVOKE ALL ON public.reservation_private_tokens FROM PUBLIC;
ALTER TABLE public.reservation_private_tokens ENABLE ROW LEVEL SECURITY;

-- Reserve and persist ciphertext in the same transaction, using the existing
-- reservation function unchanged (availability, deadlines, pricing and locking).
CREATE OR REPLACE FUNCTION public.reserve_cadb_with_private_token(
  p_raffle_id uuid, p_numbers integer[], p_buyer_name text, p_buyer_email text,
  p_buyer_phone text, p_token_hash text, p_encrypted_token text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_id uuid;
BEGIN
  IF p_encrypted_token IS NULL THEN RAISE EXCEPTION 'Falta el enlace privado cifrado'; END IF;
  v_id := public.reserve_tickets(p_raffle_id,p_numbers,p_buyer_name,p_buyer_email,p_buyer_phone,p_token_hash);
  INSERT INTO public.reservation_private_tokens(reservation_id,encrypted_token) VALUES(v_id,p_encrypted_token);
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_cadb_with_private_token(uuid,integer[],text,text,text,text,text) FROM PUBLIC;
