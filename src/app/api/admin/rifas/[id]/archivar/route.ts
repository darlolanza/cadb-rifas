import { guard,fail,ok } from "@/lib/http";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { currentAdmin } from "@/lib/auth";
import { z } from "zod";
const schema=z.object({confirmation:z.string().min(1).max(130),delivered:z.literal(true)});
export async function POST(request:Request,context:{params:Promise<{id:string}>}){
 if(demoMode()||!(await guard()))return fail("No autorizado",401);
 const user=await currentAdmin();if(!user)return fail("No autorizado",401);
 const {id}=await context.params;
 if(!z.string().uuid().safeParse(id).success)return fail("Identificador inválido",400);
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return fail("Confirmá el nombre y la entrega de todos los premios",400);
 const db=adminDb();
 const {data,error}=await db.rpc("archive_cadb_raffle",{p_raffle_id:id,p_actor:user.id,p_confirmation:parsed.data.confirmation});
 if(error)return fail(error.message,409);
 let storageWarning=false;
 const url=data?.image_url;
 if(typeof url==="string"&&url){
  try{
   const image=new URL(url);
   const endpoint=process.env.NEON_STORAGE_ENDPOINT;
   if(!endpoint)throw Error("Storage no configurado");
   if(image.origin===new URL(endpoint).origin&&image.pathname.startsWith("/portadas-rifas/")){
    const key=decodeURIComponent(image.pathname.slice("/portadas-rifas/".length));
    if(!/^[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/i.test(key))throw Error("Clave de portada inválida");
    const {data:shared,error:checkError}=await db.from("raffles").select("id").eq("image_url",url).range(0,0);
    if(checkError)throw checkError;
    if(!shared?.length){const removed=await db.storage.from("portadas-rifas").remove([key]);if(removed.error)throw removed.error;}
   }
  }catch(e){storageWarning=true;console.error("Limpieza de portada archivada",e);}
 }
 return ok({archived:true,storage_warning:storageWarning});
}
