import { createHash, createHmac, randomBytes } from "node:crypto";
import { encryptPrivateToken } from "@/lib/private-token.mjs";
import { isIP } from "node:net";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { fail, ok } from "@/lib/http";
import { reserveSchema } from "@/lib/validation";
export const runtime = "nodejs";
async function checkLimit(scope:string,value:string):Promise<Response|null>{
  const secret=process.env.NEON_AUTH_COOKIE_SECRET;
  if(!secret)return fail("Servicio temporalmente no disponible. Intentá más tarde.",503);
  const key=createHmac("sha256",secret).update(`cadb-rate-v1:${scope}:${value}`).digest("hex");
  const {data,error}=await adminDb().rpc("request_limit",{scope,key});
  if(error||!Number.isFinite(data))return fail("Servicio temporalmente no disponible. Intentá más tarde.",503);
  if(data>0)return Response.json({error:"Realizaste demasiados intentos de reserva. Volvé a intentar en unos minutos.",retry_after:data},{status:429,headers:{"Retry-After":String(data),"Cache-Control":"no-store"}});
  return null;
}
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
  // Cloudflare supplies this header; never trust a caller-provided X-Forwarded-For.
  const ip=request.headers.get("cf-connecting-ip")?.trim();
  if(process.env.NODE_ENV==="production"&&(!ip||!isIP(ip)))return fail("No se pudo verificar la conexión.",403);
  const ipLimit=await checkLimit("reservation_ip",ip&&isIP(ip)?ip:"local-development");
  if(ipLimit)return ipLimit;
  let payload: unknown;
  try { payload = await request.json(); } catch { return fail("Datos inválidos"); }
  const parsed = reserveSchema.safeParse(payload);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message || "Revisá los datos");
  const { company, captcha, ...form } = parsed.data;
  if (company) return fail("Solicitud inválida");
  try{if (!(await verifyCaptcha(captcha))) return fail("Verificación anti-spam no completada", 403);}
  catch{return fail("No se pudo verificar la solicitud. Intentá nuevamente.",503);}
  const emailLimit=await checkLimit("reservation_email",form.buyer_email.toLowerCase());
  if(emailLimit)return emailLimit;
  const phone=form.buyer_phone.replace(/\D/g,"");
  if(phone.length<7||phone.length>15)return fail("Ingresá un número de WhatsApp válido.");
  const phoneLimit=await checkLimit("reservation_phone",phone);
  if(phoneLimit)return phoneLimit;
  const { data:raffle, error:raffleError }=await adminDb().from("raffles")
    .select("id,status,draw_at,is_test").eq("id",form.raffle_id).maybeSingle();
  if(raffleError || !raffle || raffle.status!=="published")return fail("Rifa no disponible",409);
  if(raffle.draw_at && new Date(raffle.draw_at).getTime() <= Date.now())
    return fail("La venta de números se cerró al llegar la fecha del sorteo",409);
  const token = randomBytes(32).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  let encryptedToken:string;
  try{encryptedToken=encryptPrivateToken(token,process.env.RESERVATION_LINK_ENCRYPTION_KEY);}
  catch{return fail("Servicio temporalmente no disponible. Intentá más tarde.",503);}
  const { data, error } = await adminDb().rpc("reserve_tickets", {
    p_raffle_id: form.raffle_id,
    p_numbers: form.numbers,
    p_buyer_name: form.buyer_name,
    p_buyer_email: form.buyer_email,
    p_buyer_phone: form.buyer_phone,
    p_token_hash: hash,
    p_encrypted_token: encryptedToken
  });
  if (error) return fail(error.message.includes("disponible") ? "Alguno de los números ya fue reservado. Actualizá la grilla." : "No se pudo completar la reserva. Intentá nuevamente.", 409);
  return ok({ id: data, token, redirect: `/reserva/${data}?clave=${token}` }, 201);
}
