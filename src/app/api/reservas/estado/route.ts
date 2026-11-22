import { createHash } from "node:crypto";
import { adminDb } from "@/lib/supabase";
import { demoMode } from "@/lib/format";
import { fail, ok } from "@/lib/http";
export async function POST(request: Request) {
  if (demoMode()) return fail("No hay reservas reales", 503);
  const { id, token } = await request.json().catch(() => ({})) as { id?: string; token?: string };
  if (!id || !/^[a-f\d-]{36}$/i.test(id) || !token || !/^[a-f\d]{64}$/.test(token)) return fail("Enlace inválido", 400);
  const hash = createHash("sha256").update(token).digest("hex");
  const { data } = await adminDb().from("reservations").select("id,raffle_id,numbers,amount_cents,status,receipt_path,bank_snapshot,created_at").eq("id", id).eq("token_hash", hash).maybeSingle();
  if (!data) return fail("Reserva no encontrada", 404);
  const { data: raffle } = await adminDb().from("raffles").select("title,slug,draw_at").eq("id", data.raffle_id).single();
  // Se congela el CBU de cada reserva: los cambios futuros del panel no
  // redirigen accidentalmente transferencias de operaciones ya iniciadas.
  const bank = data.bank_snapshot;
  return ok({ ...data, receipt_uploaded: !!data.receipt_path, receipt_path: undefined,
    bank_snapshot: undefined, raffle, bank });
}
