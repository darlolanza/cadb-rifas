import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/supabase";
import { bankSchema } from "@/lib/validation";
import { demoMode } from "@/lib/format";
export async function PATCH(request: Request) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const parsed = bankSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message || "Revisá los datos");
  const { data, error } = await adminDb().from("club_settings").update({ ...parsed.data, updated_at: new Date().toISOString() }).eq("id", 1).select("id").single();
  if(error)return fail(error.message);
  const { currentAdmin }=await import("@/lib/supabase");const user=await currentAdmin();
  await adminDb().from("audit_log").insert({actor_id:user?.id,action:"bank_settings_updated"});
  return ok(data);
}
