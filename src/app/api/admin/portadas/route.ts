import { matchesFileSignature } from "@/lib/file-signature";
import { randomUUID } from "node:crypto";
import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
export const runtime = "nodejs";
const types: Record<string,string> = {"image/webp":"webp"};
export async function POST(request: Request) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const isPrize=form?.get("purpose")==="prize";
  const maxBytes=(isPrize?100:250)*1024;
  if (!(file instanceof File) || !types[file.type] || file.size < 1 || file.size > maxBytes) return fail(isPrize?"La foto del premio debe estar optimizada a WebP y pesar hasta 100 KB":"La portada debe estar optimizada a WebP y pesar hasta 250 KB");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesFileSignature(bytes, file.type)) return fail("La imagen no coincide con el formato seleccionado");
  const key = `${isPrize?"prize-":""}${randomUUID()}.${types[file.type]}`;
  const db = adminDb();
  const { error } = await db.storage.from("portadas-rifas").upload(key,bytes,{contentType:file.type});
  if (error) return fail("No se pudo subir la foto",500);
  return ok({ url: db.storage.from("portadas-rifas").getPublicUrl(key).data.publicUrl });
}
