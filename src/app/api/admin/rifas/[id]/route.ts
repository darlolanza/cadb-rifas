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
    const {data:live,error:liveError}=await adminDb().from("raffle_live_draws")
      .select("status").eq("raffle_id",id).maybeSingle();
    if(liveError)return fail(liveError.message,500);
    if(live)return fail("El sorteo de esta rifa ya se inició: no se puede volver a publicar ni reabrir.",409);
  }
  if(parsed.data.action==="publish"){
    const {data:raffle,error:readError}=await adminDb().from("raffles")
      .select("draw_at,permit_ref,digital_draw_approval_ref").eq("id",id).maybeSingle();
    if(readError||!raffle)return fail("Rifa no encontrada",404);
    if(!raffle.draw_at)return fail("Definí la fecha del sorteo antes de publicar.");
    if(!raffle.digital_draw_approval_ref?.trim())return fail("Falta autorización expresa del IPRA para el sorteo digital.",409);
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
  const {data:drawn,error:drawnError}=await adminDb().from("raffle_live_draws")
    .select("status").eq("raffle_id",id).maybeSingle();
  if(drawnError)return fail(drawnError.message,500);
  if(drawn)return fail("La rifa ya fue sorteada y sus condiciones están bloqueadas.",409);
  if (!original) return fail("Rifa no encontrada",404);
  const {data:locked,error:lockedError}=await adminDb().from("raffles")
    .select("prizes_locked,prize").eq("id",id).maybeSingle();
  if(lockedError)return fail(lockedError.message,500);
  // Después de publicar se congela el catálogo: la ficha no puede sobrescribir el primer premio.
  // En una rifa existente el título del premio principal se administra solo desde la lista de premios.
  const currentPrize=locked?.prize;
  const { data, error } = await adminDb().from("raffles").update({
    ...fields, prize:currentPrize, price_cents:price_pesos*100,
    draw_at: draw_at ? new Date(draw_at).toISOString() : null,
    image_url: image_url || null
  }).eq("id",id).select("id").single();
  if(error)return fail(error.message);
  const { currentAdmin }=await import("@/lib/auth");const user=await currentAdmin();
  await adminDb().from("audit_log").insert({actor_id:user?.id,action:"raffle_edit",entity_id:id});
  return ok(data);
}
