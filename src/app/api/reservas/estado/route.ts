import { createHash } from "node:crypto";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { fail, ok } from "@/lib/http";
export async function POST(request: Request) {
  if (demoMode()) return fail("No hay reservas reales", 503);
  const { id, token } = await request.json().catch(() => ({})) as { id?: string; token?: string };
  if (!id || !/^[a-f\d-]{36}$/i.test(id) || !token || !/^[a-f\d]{64}$/.test(token)) return fail("Enlace inválido", 400);
  const hash = createHash("sha256").update(token).digest("hex");
  const db=adminDb();
  const fields="id,raffle_id,numbers,amount_cents,status,receipt_path,bank_snapshot,created_at";
  let {data}=await db.from("reservations").select(fields).eq("id",id).eq("token_hash",hash).maybeSingle();
  if(!data){
    // El administrador puede emitir credenciales adicionales para el mismo enlace
    // sin recuperar la clave original ni invalidarla.
    const {data:access}=await db.from("reservation_access_links")
      .select("reservation_id").eq("reservation_id",id).eq("token_hash",hash).maybeSingle();
    if(access){
      const result=await db.from("reservations").select(fields).eq("id",id).maybeSingle();
      data=result.data;
    }
  }
  if(!data)return fail("Reserva no encontrada",404);
  const { data: raffle } = await adminDb().from("raffles").select("title,slug,draw_at,mode,prize,pickup_details").eq("id", data.raffle_id).single();
  // Con el mismo enlace privado, el comprador puede consultar los números
  // ya pagados aunque se hayan separado de los que siguen pendientes.
  const {data:partialConfirmations,error:relatedError}=await adminDb().from("reservations")
    .select("numbers,amount_cents,status,confirmed_at")
    .eq("parent_reservation_id",id);
  if(relatedError)return fail("No se pudo verificar el estado de los números",500);
  const confirmed=(partialConfirmations||[]).filter((item:{status:string})=>item.status==="confirmed");
  const confirmedNumbers:number[]=confirmed.flatMap((item:{numbers:number[]})=>item.numbers).sort((a:number,b:number)=>a-b);
  const confirmedAmountCents=confirmed.reduce((sum:number,item:{amount_cents:number|string})=>sum+Number(item.amount_cents),0);
  // Se congela el CBU de cada reserva: los cambios futuros del panel no
  // redirigen accidentalmente transferencias de operaciones ya iniciadas.
  const bank = data.bank_snapshot;
  return ok({ ...data, receipt_uploaded: !!data.receipt_path, receipt_path: undefined,
    bank_snapshot: undefined, raffle, bank, confirmed_numbers:confirmedNumbers,
    confirmed_amount_cents:confirmedAmountCents });
}
