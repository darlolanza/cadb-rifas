import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { raffleSchema,prizeListSchema,isOwnedPrizeImage } from "@/lib/validation";
import { demoMode } from "@/lib/format";
export async function POST(request: Request) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const body=await request.json().catch(()=>null);
  const parsed = raffleSchema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message || "Datos inválidos");
  const { price_pesos, draw_at, image_url, ...data } = parsed.data;
  if(data.mode==="draw"){
    const prizes=prizeListSchema.safeParse(body?.prizes??[{title:data.prize,description:""}]);
    if(!prizes.success)return fail("Revisá los nombres y la cantidad de premios");
    if(prizes.data.length>data.ticket_count)return fail("Los premios no pueden superar la cantidad de números");
    if(prizes.data.some(p=>!isOwnedPrizeImage(p.image_url,process.env.NEON_STORAGE_ENDPOINT)))return fail("La foto debe cargarse desde el Club");
    const {currentAdmin}=await import("@/lib/auth");const user=await currentAdmin();
    if(!user)return fail("No autorizado",401);
    const {data:created,error}=await adminDb().rpc("create_draw_with_prizes",{p_actor:user.id,p_raffle:{...data,prize:prizes.data[0].title,price_cents:price_pesos*100,draw_at:draw_at?new Date(draw_at).toISOString():null,image_url:image_url||null},p_prizes:prizes.data});
    if(error)return fail(error.message);
    return ok(created,201);
  }
  const { data: raffle, error } = await adminDb().from("raffles").insert({
    ...data, price_cents: price_pesos * 100,
    draw_at: draw_at ? new Date(draw_at).toISOString() : null,
    image_url: image_url || null, status: "draft"
  }).select("id,slug").single();
  if (error) return fail(error.message);
  const { currentAdmin } = await import("@/lib/auth");
  const user = await currentAdmin();
  await adminDb().from("audit_log").insert({actor_id:user?.id,action:"raffle_create",entity_id:raffle.id,metadata:{slug:raffle.slug}});
  return ok(raffle,201);
}
