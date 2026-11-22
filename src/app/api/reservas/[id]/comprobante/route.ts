import { matchesFileSignature } from "@/lib/file-signature";
import { createHash, randomUUID } from "node:crypto";
import { adminDb } from "@/lib/supabase";
import { fail, ok } from "@/lib/http";
import { demoMode } from "@/lib/format";
export const runtime = "nodejs";
const types: Record<string,string> = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf"};
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (demoMode()) return fail("Demostración: no se reciben comprobantes", 503);
  const { id } = await context.params;
  const form = await request.formData().catch(() => null);
  const token = form?.get("token");
  const file = form?.get("file");
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return fail("Token inválido", 403);
  if (!(file instanceof File)) return fail("Seleccioná un archivo");
  if (!types[file.type] || file.size > 5 * 1024 * 1024 || file.size === 0) return fail("Aceptamos JPG, PNG, WebP o PDF, hasta 5 MB");
  const db = adminDb();
  const hash = createHash("sha256").update(token).digest("hex");
  const { data: reservation } = await db.from("reservations").select("id,status,receipt_path").eq("id", id).eq("token_hash", hash).maybeSingle();
  if (!reservation) return fail("Reserva no encontrada", 404);
  if (reservation.status !== "pending") return fail("Esta reserva ya fue resuelta", 409);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesFileSignature(bytes, file.type)) return fail("El comprobante no coincide con el formato seleccionado");
  const key = `${id}/${randomUUID()}.${types[file.type]}`;
  const { error: uploadError } = await db.storage.from("comprobantes").upload(key, bytes, { contentType: file.type, upsert: false });
  if (uploadError) return fail("No se pudo subir el comprobante", 500);
  const { data: updated, error } = await db.from("reservations").update({ receipt_path: key }).eq("id", id).eq("status", "pending").select("id").maybeSingle();
  if (error || !updated) {
    await db.storage.from("comprobantes").remove([key]);
    return fail("La reserva cambió de estado", 409);
  }
  if (reservation.receipt_path) await db.storage.from("comprobantes").remove([reservation.receipt_path]);
  return ok({ success: true });
}
