import { guard,fail,ok } from "@/lib/http";
import { demoMode } from "@/lib/format";
import { sendConfirmation } from "@/lib/email";
export async function POST(_request:Request, context:{params:Promise<{id:string}>}){
  if(demoMode()||!(await guard()))return fail("No autorizado",401);
  const {id}=await context.params;const result=await sendConfirmation(id);
  return result.sent?ok(result):fail(result.reason||"No se pudo enviar correo",503);
}
