import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";
import { z } from "zod";

const schema=z.object({
  action:z.enum(["confirm","reject"]),
  payment_reference:z.string().max(120).default(""),
  verified:z.boolean().default(false),
  numbers:z.array(z.number().int().positive()).min(1).max(20).optional()
});

export async function PATCH(request:Request,context:{params:Promise<{id:string}>}){
  if(demoMode()||!(await guard()))return fail("No autorizado",401);
  const {id}=await context.params;
  if(!z.string().uuid().safeParse(id).success)return fail("Reserva inválida",400);
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return fail("Datos inválidos",400);

  const {action,payment_reference,numbers}=parsed.data;
  if(action==="confirm"&&(!parsed.data.verified||payment_reference.trim().length<4))
    return fail("Tenés que comprobar la acreditación bancaria e ingresar una referencia",400);

  const user=await currentAdmin();
  if(!user)return fail("No autorizado",401);
  const db=adminDb();
  const {data:reservation,error:readError}=await db.from("reservations")
    .select("id,status,numbers,amount_cents,parent_reservation_id")
    .eq("id",id).maybeSingle();
  if(readError)return fail("No se pudo consultar la reserva",500);
  if(!reservation)return fail("Reserva inexistente",404);
  if(reservation.status!=="pending")return fail("Esta reserva ya fue resuelta",409);

  if(action==="reject"){
    const {error}=await db.rpc("review_reservation",{
      p_reservation_id:id,p_action:"reject",p_payment_reference:"",p_actor:user.id
    });
    if(error)return fail(error.message,409);
    return ok({success:true});
  }

  // Los números deben pertenecer a la reserva y no pueden repetirse.
  const original:number[]=reservation.numbers;
  const selected:number[]=numbers??original;
  if(new Set(selected).size!==selected.length||selected.some(n=>!original.includes(n)))
    return fail("Seleccioná únicamente los números pendientes de esta reserva",400);
  const unit=Number(reservation.amount_cents)/original.length;
  if(!Number.isSafeInteger(unit)||unit<=0)return fail("Importe de reserva inválido",409);

  if(selected.length===original.length){
    const {error}=await db.rpc("review_reservation",{
      p_reservation_id:id,p_action:"confirm",p_payment_reference:payment_reference,p_actor:user.id
    });
    if(error)return fail(error.message,409);
    return ok({success:true,confirmed_reservation_id:id,confirmed_numbers:selected,
      confirmed_amount_cents:unit*selected.length,pending_numbers:[],pending_amount_cents:0});
  }

  if(reservation.parent_reservation_id)
    return fail("Una operación derivada no puede subdividirse",409);

  const {data,error}=await db.rpc("confirm_reservation_numbers",{
    p_reservation_id:id,p_numbers:selected,p_payment_reference:payment_reference,p_actor:user.id
  });
  if(error)return fail(error.message,409);
  return ok({success:true,...data});
}
