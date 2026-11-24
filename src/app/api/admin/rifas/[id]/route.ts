import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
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
  if(parsed.data.action!=="close"){
    const {data:completed,error:completedError}=await adminDb().from("raffle_draws")
      .select("status").eq("raffle_id",id).maybeSingle();
    if(completedError)return fail(completedError.message,500);
    if(completed?.status==="verified")return fail("Esta rifa ya tiene un resultado oficial verificado y no puede reabrirse.",409);
  }
  if (parsed.data.action === "publish") {
    const { data: raffle, error: readError } = await adminDb().from("raffles").select("ticket_count,draw_at").eq("id",id).maybeSingle();
    if(readError || !raffle)return fail("Rifa no encontrada",404);
    if(raffle.ticket_count===300){
      const { data: draw, error: drawError } = await adminDb().from("raffle_draws").select("official_draw_id,rule_code").eq("raffle_id",id).maybeSingle();
      if(drawError || !raffle.draw_at || !draw?.official_draw_id || draw.rule_code!=="lotba300_v1")return fail("Para publicar 300 números, definí primero fecha y sorteo oficial en Sorteos y resultados.");
    }
  }
  const { data, error } = await adminDb().from("raffles").update({ status: parsed.data.action === "publish" ? "published" : parsed.data.action === "close" ? "closed" : "draft" }).eq("id", id).select("id,status").single();
  if(error)return fail(error.message);
  const { currentAdmin }=await import("@/lib/auth");const user=await currentAdmin();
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
  const { currentAdmin }=await import("@/lib/auth");const user=await currentAdmin();
  await adminDb().from("audit_log").insert({actor_id:user?.id,action:"raffle_edit",entity_id:id});
  return ok(data);
}
