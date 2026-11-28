import {z} from "zod";
import {adminDb} from "@/lib/neon-db";
import {currentAdmin} from "@/lib/auth";
import {demoMode} from "@/lib/format";
import {fail,ok} from "@/lib/http";
import {prizeListSchema,isOwnedPrizeImage} from "@/lib/validation";
const schema=z.object({prizes:prizeListSchema});
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}){
 if(demoMode())return fail("Modo demostración",503);
 const user=await currentAdmin();if(!user)return fail("No autorizado",401);
 const {id}=await params;
 if(!z.string().uuid().safeParse(id).success)return fail("Rifa inválida",400);
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return fail(parsed.error.issues[0]?.message||"Revisá la lista de premios",400);
 if(parsed.data.prizes.some(p=>!isOwnedPrizeImage(p.image_url,process.env.NEON_STORAGE_ENDPOINT)))return fail("La foto debe cargarse desde el Club",400);
 const {data,error}=await adminDb().rpc("save_raffle_prizes",{
  p_raffle_id:id,p_actor:user.id,p_prizes:parsed.data.prizes
 });
 if(error)return fail(error.message,409);
 return ok({count:data});
}
