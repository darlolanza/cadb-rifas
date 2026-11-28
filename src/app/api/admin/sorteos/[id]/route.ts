import { z } from "zod";
import { fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { currentAdmin } from "@/lib/auth";
export const dynamic="force-dynamic";
const schema=z.object({action:z.enum(["start","reveal","confirm"]),authorization_confirmed:z.boolean().optional()});
export async function PUT(request:Request,context:{params:Promise<{id:string}>}){
  if(demoMode())return fail("Modo demostración",503);
  const user=await currentAdmin();
  if(!user)return fail("No autorizado",401);
  const {id}=await context.params;
  if(!z.string().uuid().safeParse(id).success)return fail("Rifa inválida",400);
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return fail("Acción inválida",400);
  const {data:campaign,error:campaignError}=await adminDb().from("raffles").select("mode,is_test").eq("id",id).maybeSingle();
  if(campaignError||!campaign)return fail("Campaña inexistente",404);
  if(campaign.mode==="sale")return fail("Las ventas de productos no se sortean",409);
  if(parsed.data.action==="start"&&!campaign.is_test&&parsed.data.authorization_confirmed!==true)return fail("Confirmá la autorización vigente para el sorteo digital",409);
  const operation={
    start:"start_multi_draw",
    reveal:"reveal_multi_prize",
    confirm:"confirm_multi_prize"
  }[parsed.data.action];
  const {data,error}=await adminDb().rpc(operation,{p_raffle_id:id,p_actor:user.id,p_authorization_confirmed:!campaign.is_test&&parsed.data.authorization_confirmed===true});
  if(error)return fail(error.message,409);
  return ok(data,parsed.data.action==="start"?201:200);
}
