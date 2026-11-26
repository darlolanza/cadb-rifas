import { createHash, randomBytes } from "node:crypto";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { fail, ok } from "@/lib/http";
import { reserveSchema } from "@/lib/validation";
export const runtime = "nodejs";
async function verifyCaptcha(token?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return process.env.NODE_ENV !== "production"; // Anti-bot mandatory in production.
  if (!token) return false;
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", body: new URLSearchParams({ secret, response: token }), cache: "no-store"
  });
  const result = await response.json() as { success?: boolean };
  return !!result.success;
}
export async function POST(request: Request) {
  if (demoMode()) return fail("Demostración: las reservas reales están desactivadas", 503);
  let payload: unknown;
  try { payload = await request.json(); } catch { return fail("Datos inválidos"); }
  const parsed = reserveSchema.safeParse(payload);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message || "Revisá los datos");
  const { company, captcha, ...form } = parsed.data;
  if (company) return fail("Solicitud inválida");
  if (!(await verifyCaptcha(captcha))) return fail("Verificación anti-spam no completada", 403);
  const { data:raffle, error:raffleError }=await adminDb().from("raffles")
    .select("id,status,draw_at,is_test").eq("id",form.raffle_id).maybeSingle();
  if(raffleError || !raffle || raffle.status!=="published")return fail("Rifa no disponible",409);
  if(raffle.draw_at && new Date(raffle.draw_at).getTime() <= Date.now())
    return fail("La venta de números se cerró al llegar la fecha del sorteo",409);
  const token = randomBytes(32).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  const { data, error } = await adminDb().rpc("reserve_tickets", {
    p_raffle_id: form.raffle_id,
    p_numbers: form.numbers,
    p_buyer_name: form.buyer_name,
    p_buyer_email: form.buyer_email,
    p_buyer_phone: form.buyer_phone,
    p_token_hash: hash
  });
  if (error) return fail(error.message.includes("disponible") ? "Alguno de los números ya fue reservado. Actualizá la grilla." : error.message, 409);
  return ok({ id: data, token, redirect: `/reserva/${data}?clave=${token}` }, 201);
}
