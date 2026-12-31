import { createHash, randomBytes } from "node:crypto";
import { guard, fail, ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { currentAdmin } from "@/lib/auth";
import { decryptPrivateToken } from "@/lib/private-token.mjs";
import { siteUrl, demoMode } from "@/lib/format";

export const runtime="nodejs";

/** Recupera la clave original cifrada o emite un enlace adicional para reservas antiguas. */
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
  const {data:original,error:originalError}=await db.from("reservations")
    .select("id,token_hash").eq("id",reservationId).maybeSingle();
  if(originalError||!original)return fail("No se pudo consultar la reserva original",500);
  const {data:stored,error:storedError}=await db.from("reservation_private_tokens")
    .select("encrypted_token").eq("reservation_id",reservationId).maybeSingle();
  if(storedError)return fail("No se pudo consultar el enlace privado",500);
  if(stored){
    try{
      const token=decryptPrivateToken(stored.encrypted_token,original.token_hash,process.env.RESERVATION_LINK_ENCRYPTION_KEY);
      return ok({url:siteUrl()+"/reserva/"+reservationId+"?clave="+token,kind:"original"});
    }catch{return fail("No se pudo recuperar el enlace original. Revisá la configuración de cifrado.",503);}
  }
  const token=randomBytes(32).toString("hex");
  const tokenHash=createHash("sha256").update(token).digest("hex");
  const {error}=await db.from("reservation_access_links").insert({
    reservation_id:reservationId,token_hash:tokenHash,created_by:admin.id
  });
  if(error)return fail("No se pudo generar el enlace privado",500);

  const url=`${siteUrl()}/reserva/${reservationId}?clave=${token}`;
  return ok({url,kind:"additional"});
}
