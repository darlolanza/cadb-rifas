import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/supabase";
import { raffleSchema } from "@/lib/validation";
import { demoMode } from "@/lib/format";
export async function POST(request: Request) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const parsed = raffleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message || "Datos inválidos");
  const { price_pesos, draw_at, image_url, ...data } = parsed.data;
  const { data: raffle, error } = await adminDb().from("raffles").insert({
    ...data, price_cents: price_pesos * 100,
    draw_at: draw_at ? new Date(draw_at).toISOString() : null,
    image_url: image_url || null, status: "draft"
  }).select("id,slug").single();
  if (error) return fail(error.message);
  const { currentAdmin } = await import("@/lib/supabase");
  const user = await currentAdmin();
  await adminDb().from("audit_log").insert({actor_id:user?.id,action:"raffle_create",entity_id:raffle.id,metadata:{slug:raffle.slug}});
  return ok(raffle,201);
}
