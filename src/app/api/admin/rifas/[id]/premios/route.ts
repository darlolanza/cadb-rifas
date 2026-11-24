import {z} from "zod";
import {adminDb} from "@/lib/neon-db";
import {currentAdmin} from "@/lib/auth";
import {demoMode} from "@/lib/format";
import {fail,ok} from "@/lib/http";
const schema=z.object({prizes:z.array(z.object({
 title:z.string().trim().min(2).max(160),description:z.string().trim().max(1200)
})).min(1).max(50)});
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}){
 if(demoMode())return fail("Modo demostración",503);
 const user=await currentAdmin();if(!user)return fail("No autorizado",401);
 const {id}=await params;
 if(!z.string().uuid().safeParse(id).success)return fail("Rifa inválida",400);
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return fail(parsed.error.issues[0]?.message||"Revisá la lista de premios",400);
 const {data,error}=await adminDb().rpc("save_raffle_prizes",{
  p_raffle_id:id,p_actor:user.id,p_prizes:parsed.data.prizes
 });
 if(error)return fail(error.message,409);
 return ok({count:data});
}
