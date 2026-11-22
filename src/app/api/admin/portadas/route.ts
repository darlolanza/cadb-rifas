import { matchesFileSignature } from "@/lib/file-signature";
import { randomUUID } from "node:crypto";
import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/supabase";
import { demoMode } from "@/lib/format";
export const runtime = "nodejs";
const types: Record<string,string> = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
export async function POST(request: Request) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || !types[file.type] || file.size < 1 || file.size > 6*1024*1024) return fail("Subí una foto JPG, PNG o WebP menor a 6 MB");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesFileSignature(bytes, file.type)) return fail("La imagen no coincide con el formato seleccionado");
  const key = `${randomUUID()}.${types[file.type]}`;
  const db = adminDb();
  const { error } = await db.storage.from("portadas-rifas").upload(key,bytes,{contentType:file.type});
  if (error) return fail("No se pudo subir la foto",500);
  return ok({ url: db.storage.from("portadas-rifas").getPublicUrl(key).data.publicUrl });
}
