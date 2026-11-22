import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/supabase";
import { demoMode } from "@/lib/format";
import { z } from "zod";
import { raffleSchema } from "@/lib/validation";
const schema = z.object({
  action: z.enum(["publish","close","draft"])
});
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Acción inválida");
  const { data, error } = await adminDb().from("raffles").update({ status: parsed.data.action === "publish" ? "published" : parsed.data.action === "close" ? "closed" : "draft" }).eq("id", id).select("id,status").single();
  if(error)return fail(error.message);
  const { currentAdmin }=await import("@/lib/supabase");const user=await currentAdmin();
  await adminDb().from("audit_log").insert({actor_id:user?.id,action:`raffle_${parsed.data.action}`,entity_id:id});
  return ok(data);
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const { id } = await context.params;
  const parsed = raffleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message || "Datos inválidos");
  const { price_pesos, ticket_count, slug, draw_at, image_url, ...fields } = parsed.data;
  const { data: original } = await adminDb().from("raffles").select("status").eq("id", id).maybeSingle();
  if (!original) return fail("Rifa no encontrada",404);
  const { data, error } = await adminDb().from("raffles").update({
    ...fields, price_cents:price_pesos*100,
    draw_at: draw_at ? new Date(draw_at).toISOString() : null,
    image_url: image_url || null
  }).eq("id",id).select("id").single();
  if(error)return fail(error.message);
  const { currentAdmin }=await import("@/lib/supabase");const user=await currentAdmin();
  await adminDb().from("audit_log").insert({actor_id:user?.id,action:"raffle_edit",entity_id:id});
  return ok(data);
}
