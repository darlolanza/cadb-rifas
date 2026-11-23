import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/db";
import { demoMode } from "@/lib/format";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const { id } = await context.params;
  const db = adminDb();
  const { data } = await db.from("reservations").select("receipt_path").eq("id", id).maybeSingle();
  if (!data?.receipt_path) return fail("No hay comprobante", 404);
  return ok({ url: `/api/admin/comprobantes/${encodeURIComponent(id)}/archivo` });
}
