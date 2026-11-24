import { z } from "zod";
import { fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { currentAdmin } from "@/lib/auth";
export const dynamic="force-dynamic";
const schema=z.object({action:z.enum(["start","reveal","confirm"])});
export async function PUT(request:Request,context:{params:Promise<{id:string}>}){
  if(demoMode())return fail("Modo demostración",503);
  const user=await currentAdmin();
  if(!user)return fail("No autorizado",401);
  const {id}=await context.params;
  if(!z.string().uuid().safeParse(id).success)return fail("Rifa inválida",400);
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return fail("Acción inválida",400);
  const db=adminDb();
  if(parsed.data.action==="start"){
    const {data,error}=await db.rpc("start_live_draw",{p_raffle_id:id,p_actor:user.id});
    if(error)return fail(error.message,409);
    return ok(data,201);
  }
  if(parsed.data.action==="reveal"){
    const {data,error}=await db.from("raffle_live_draws")
      .select("status,winner_number").eq("raffle_id",id).maybeSingle();
    if(error)return fail(error.message,500);
    if(!data)return fail("El sorteo todavía no se inició",409);
    return ok({status:data.status,winner_number:data.winner_number});
  }
  const {data,error}=await db.rpc("confirm_live_draw",{p_raffle_id:id,p_actor:user.id});
  if(error)return fail(error.message,409);
  return ok(data);
}
