import { createHash, randomBytes } from "node:crypto";
import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";

export const runtime="nodejs";

/** Crea un enlace privado adicional, sin reemplazar la clave original del comprador. */
export async function POST(_request:Request,context:{params:Promise<{id:string}>}){
  if(demoMode()||!(await guard()))return fail("No autorizado",401);
  const {id}=await context.params;
  if(!/^[a-f0-9-]{36}$/i.test(id))return fail("Reserva inválida",400);
  const admin=await currentAdmin();
  if(!admin)return fail("No autorizado",401);
  const db=adminDb();
  const {data:operation,error:readError}=await db.from("reservations")
    .select("id,status,parent_reservation_id").eq("id",id).maybeSingle();
  if(readError)return fail("No se pudo consultar la reserva",500);
  if(!operation||operation.status!=="confirmed")return fail("Solo se comparte la confirmación de números acreditados",409);

  // Una operación parcial apunta a la reserva original: allí se ven
  // tanto los números confirmados como los que continúan pendientes.
  const reservationId:string=operation.parent_reservation_id||operation.id;
  const token=randomBytes(32).toString("hex");
  const tokenHash=createHash("sha256").update(token).digest("hex");
  const {error}=await db.from("reservation_access_links").insert({
    reservation_id:reservationId,token_hash:tokenHash,created_by:admin.id
  });
  if(error)return fail("No se pudo generar el enlace privado",500);

  const url=`https://cadb-rifas.ushapps.workers.dev/reserva/${reservationId}?clave=${token}`;
  return ok({url});
}
