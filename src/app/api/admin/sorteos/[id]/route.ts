import { z } from "zod";
import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { currentAdmin } from "@/lib/auth";
import { calculateDraw300, DRAW_RULE_300_CODE } from "@/lib/draw-rule.mjs";

const configure = z.object({
  action: z.literal("configure"),
  official_draw_id: z.string().trim().regex(/^[0-9]{1,20}$/, "Ingresá el número de sorteo oficial (solo dígitos).")
});
const verify = z.object({
  action: z.literal("verify"),
  official_result_url: z.string().url().max(1200),
  extract_numbers: z.string().min(75).max(2000)
});
const schema = z.discriminatedUnion("action",[configure,verify]);

function officialUrl(value:string,drawId:string):boolean{
  try{
    const u=new URL(value);
    return u.protocol==="https:" &&
      u.hostname==="quiniela.loteriadelaciudad.gob.ar" &&
      ["/extractoOficial.php","/export/export_pdf.php"].includes(u.pathname) &&
      u.searchParams.get("sorteo")===drawId;
  }catch{return false;}
}

export async function PUT(request:Request,context:{params:Promise<{id:string}>}){
  if(demoMode() || !(await guard()))return fail("No autorizado",401);
  const {id}=await context.params;
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return fail(parsed.error.issues[0]?.message||"Datos inválidos");
  const db=adminDb();
  const {data:raffle,error:raffleError}=await db.from("raffles")
    .select("id,ticket_count,status,draw_at,permit_ref").eq("id",id).maybeSingle();
  if(raffleError||!raffle)return fail("Rifa no encontrada",404);
  if(raffle.ticket_count!==300)return fail("Por ahora solo está disponible el cálculo oficial de 300 números",409);
  const {data:current,error:drawError}=await db.from("raffle_draws").select("*").eq("raffle_id",id).maybeSingle();
  if(drawError)return fail(drawError.message,500);
  if(current?.status==="verified")return fail("Resultado verificado e inmutable. No se puede modificar desde el panel.",409);
  const user=await currentAdmin();
  if(!user)return fail("No autorizado",401);

  if(parsed.data.action==="configure"){
    if(raffle.status!=="draft")return fail("La fuente del sorteo debe fijarse antes de publicar la rifa.",409);
    if(!raffle.draw_at)return fail("Definí primero la fecha del sorteo en Editar rifa.",409);
    const values={
      raffle_id:id,provider:"Lotería de la Ciudad (LOTBA)",
      modality:"Quiniela de la Ciudad - Nocturna",rule_code:DRAW_RULE_300_CODE,
      official_draw_id:parsed.data.official_draw_id,updated_at:new Date().toISOString()
    };
    const result=await (current
      ? db.from("raffle_draws").update(values).eq("raffle_id",id).select("raffle_id,official_draw_id").single()
      : db.from("raffle_draws").insert(values).select("raffle_id,official_draw_id").single());
    if(result.error)return fail(result.error.message,400);
    await db.from("audit_log").insert({actor_id:user.id,action:"draw_configure",entity_id:id,
      metadata:{official_draw_id:parsed.data.official_draw_id,rule:DRAW_RULE_300_CODE}});
    return ok(result.data);
  }

  if(raffle.status!=="closed")return fail("Cerrá la rifa antes de registrar el resultado oficial.",409);
  if(!raffle.draw_at || new Date(raffle.draw_at).getTime()>Date.now())return fail("No se puede publicar el resultado antes de la fecha programada.",409);
  if(!raffle.permit_ref?.trim())return fail("Falta la referencia de autorización del sorteo.",409);
  if(!current?.official_draw_id)return fail("No se configuró el sorteo oficial antes de publicar.",409);
  if(!officialUrl(parsed.data.official_result_url,current.official_draw_id))return fail("Pegá la URL del extracto oficial de LOTBA correspondiente al número de sorteo configurado.",400);
  const {data:pending,error:pendingError}=await db.from("reservations")
    .select("id").eq("raffle_id",id).eq("status","pending").range(0,0);
  if(pendingError)return fail(pendingError.message,500);
  if(pending?.length)return fail("Todavía hay reservas pendientes. Resolvelas antes de publicar el resultado.",409);
  let calc:ReturnType<typeof calculateDraw300>;
  try{calc=calculateDraw300(parsed.data.extract_numbers);}
  catch(e){return fail(e instanceof Error?e.message:"Extracto inválido");}
  const {data:ticket,error:ticketError}=await db.from("tickets")
    .select("number,status").eq("raffle_id",id).eq("number",calc.winningTicket).maybeSingle();
  if(ticketError||!ticket)return fail("No existe el número calculado en la emisión.",500);
  const update=await db.from("raffle_draws").update({
    official_result_url:parsed.data.official_result_url,extract_numbers:calc.positions.join("\n"),
    picked_position:calc.position,picked_lottery_number:calc.lotteryNumber,
    winning_ticket:calc.winningTicket,status:"verified",verified_by:user.id,
    verified_at:new Date().toISOString(),updated_at:new Date().toISOString()
  }).eq("raffle_id",id).eq("status","configured").select("raffle_id,winning_ticket,status").single();
  if(update.error)return fail(update.error.message,409);
  await db.from("audit_log").insert({actor_id:user.id,action:"draw_result_verified",entity_id:id,
    metadata:{official_draw_id:current.official_draw_id,winning_ticket:calc.winningTicket,
      picked_position:calc.position,lottery_number:calc.lotteryNumber,ticket_status:ticket.status,
      official_result_url:parsed.data.official_result_url}});
  return ok({...update.data,ticket_sold:ticket.status==="sold"});
}
