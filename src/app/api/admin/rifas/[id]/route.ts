import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { z } from "zod";
import { raffleSchema } from "@/lib/validation";
const schema = z.object({
  action: z.enum(["publish","close","draft","postpone"]), expected: z.string().datetime({offset:true}).optional(), draw_at: z.string().datetime({offset:true}).optional()
});
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (demoMode() || !(await guard())) return fail("No autorizado", 401);
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Acción inválida");
  if(parsed.data.action==="postpone"){const {currentAdmin}=await import("@/lib/auth");const user=await currentAdmin();if(!user)return fail("No autorizado",401);if(!parsed.data.expected||!parsed.data.draw_at)return fail("Elegí fecha y hora");const {data,error}=await adminDb().rpc("postpone_draw",{p_id:id,p_expected:parsed.data.expected,p_new:parsed.data.draw_at,p_actor:user.id});return error?fail(error.message,409):ok(data);}
  if(parsed.data.action!=="close"){
    const {data:live,error:liveError}=await adminDb().from("raffle_live_draws")
      .select("status").eq("raffle_id",id).maybeSingle();
    if(liveError)return fail(liveError.message,500);
    if(live)return fail("El sorteo de esta rifa ya se inició: no se puede volver a publicar ni reabrir.",409);
  }
  if(parsed.data.action==="publish"){
    const {data:raffle,error:readError}=await adminDb().from("raffles")
      .select("mode,draw_at,permit_ref,pickup_details,digital_draw_approval_ref").eq("id",id).maybeSingle();
    if(readError||!raffle)return fail("Rifa no encontrada",404);
    if(raffle.mode!=="sale"&&!raffle.draw_at)return fail("Definí la fecha del sorteo antes de publicar.");
    if(raffle.mode==="sale"&&(!raffle.pickup_details||raffle.pickup_details.trim().length<10))return fail("Completá dónde y cuándo se retiran los productos.");
    // La aprobación específica es necesaria para ejecutar el sorteo digital, no para publicar la campaña.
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
  const { price_pesos, ticket_count, slug, draw_at, image_url, mode, ...fields } = parsed.data;
  const { data: original } = await adminDb().from("raffles").select("status,draw_at").eq("id", id).maybeSingle();
  const {data:drawn,error:drawnError}=await adminDb().from("raffle_live_draws")
    .select("status").eq("raffle_id",id).maybeSingle();
  if(drawnError)return fail(drawnError.message,500);
  if(drawn)return fail("La rifa ya fue sorteada y sus condiciones están bloqueadas.",409);
  if (!original) return fail("Rifa no encontrada",404);
  const {data:currentMode}=await adminDb().from("raffles").select("mode").eq("id",id).maybeSingle();
  if(mode!==(currentMode?.mode||"draw"))return fail("La modalidad no se puede cambiar después de crear el bono.",409);
  const {data:locked,error:lockedError}=await adminDb().from("raffles")
    .select("prizes_locked,prize").eq("id",id).maybeSingle();
  if(lockedError)return fail(lockedError.message,500);
  // Después de publicar se congela el catálogo: la ficha no puede sobrescribir el primer premio.
  // En una rifa existente el título del premio principal se administra solo desde la lista de premios.
  const currentPrize=locked?.prize;
  const { data, error } = await adminDb().from("raffles").update({
    ...fields, ticket_count, prize:mode==="sale"?parsed.data.prize:currentPrize, price_cents:price_pesos*100,
    ...(original.status==="draft"?{draw_at:draw_at ? new Date(draw_at).toISOString() : null}:{}),
    image_url: image_url || null
  }).eq("id",id).select("id").single();
  if(error)return fail(error.message);
  const { currentAdmin }=await import("@/lib/auth");const user=await currentAdmin();
  await adminDb().from("audit_log").insert({actor_id:user?.id,action:"raffle_edit",entity_id:id});
  return ok(data);
}

const deleteSchema=z.object({confirmation:z.string().min(1).max(130)});

export async function DELETE(request:Request,context:{params:Promise<{id:string}>}){
  if(demoMode() || !(await guard()))return fail("No autorizado",401);
  const {id}=await context.params;
  if(!z.string().uuid().safeParse(id).success)return fail("Identificador inválido",400);
  const parsed=deleteSchema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return fail("Escribí el nombre de la rifa para confirmar",400);
  const {currentAdmin}=await import("@/lib/auth");
  const user=await currentAdmin();
  if(!user)return fail("No autorizado",401);
  const db=adminDb();
  const {data:raffle,error:readError}=await db.from("raffles").select("id,title").eq("id",id).maybeSingle();
  if(readError)return fail("No se pudo verificar la rifa",500);
  if(!raffle)return fail("Rifa no encontrada",404);
  if(parsed.data.confirmation!==raffle.title)return fail("El nombre no coincide con la rifa",400);

  // La función en Neon elimina todos los registros de esta rifa en una sola transacción.
  // Protege los sorteos iniciados y registra quién ejecutó la eliminación.
  const {data,error}=await db.rpc("delete_cadb_raffle",{p_raffle_id:id,p_actor:user.id});
  if(error){
    if(error.message.includes("sorteo iniciado")||error.message.includes("resultado verificado"))
      return fail(error.message,409);
    console.error("Error al eliminar rifa:",error.message);
    return fail("No se pudo eliminar la rifa de forma segura",500);
  }

  let storageWarning=false;
  const keys=Array.isArray(data?.receipts)
    ?data.receipts.filter((key:unknown):key is string=>typeof key==="string" && key.length>0)
    :[];
  if(keys.length){
    const removed=await db.storage.from("comprobantes").remove(keys);
    if(removed.error){
      storageWarning=true;
      console.error("Falló la limpieza de comprobantes:",removed.error.message);
    }
  }

  // Borrar la portada solo si pertenece al bucket del Club y no se usa en otra rifa.
  const url=data?.image_url;
  const endpoint=process.env.NEON_STORAGE_ENDPOINT;
  if(typeof url==="string" && endpoint){
    try{
      const image=new URL(url);
      const origin=new URL(endpoint);
      const prefix="/portadas-rifas/";
      if(image.origin===origin.origin && image.pathname.startsWith(prefix)){
        const key=decodeURIComponent(image.pathname.slice(prefix.length));
        const {data:shared,error:checkError}=await db.from("raffles").select("id").eq("image_url",url).range(0,0);
        if(checkError){
          storageWarning=true;
          console.error("No se pudo verificar la portada compartida:",checkError.message);
        }else if(!shared?.length && key && !key.includes("/") && !key.includes("\\") && !key.includes("..")){
          const removed=await db.storage.from("portadas-rifas").remove([key]);
          if(removed.error){
            storageWarning=true;
            console.error("Falló la limpieza de portada:",removed.error.message);
          }
        }
      }
    }catch{
      storageWarning=true;
      console.error("Formato de URL de portada inválido durante la limpieza");
    }
  }
  return ok({deleted:true,storage_warning:storageWarning});
}
