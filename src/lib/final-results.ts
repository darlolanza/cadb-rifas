import "server-only";
import {adminDb} from "./neon-db";
import {demoMode} from "./format";
export type Winner={ordinal:number;title:string;winner_number:number};
export type FinalResults={id:string;slug:string;title:string;ticket_count:number;draw_at:string|null;is_test:boolean;winners:Winner[]};
export async function finalResults(value:string,field:"id"|"slug"):Promise<FinalResults|null>{
  if(demoMode())return null;
  const db=adminDb();
  const {data:raffle,error}=await db.from("raffles").select("id,slug,title,ticket_count,draw_at,status,mode,is_test").eq(field,value).maybeSingle();
  if(error)throw error;
  if(!raffle||raffle.mode==="sale"||raffle.status!=="closed"||(field==="slug"&&raffle.is_test))return null;
  const [draw,prizes]=await Promise.all([
    db.from("raffle_live_draws").select("status").eq("raffle_id",raffle.id).maybeSingle(),
    db.from("raffle_prizes").select("ordinal,title,status,winner_number").eq("raffle_id",raffle.id).order("ordinal")
  ]);
  if(draw.error||prizes.error)throw new Error("No se pudieron consultar los resultados");
  if(draw.data?.status!=="confirmed"||!prizes.data?.length||prizes.data.some((p:{status:string;winner_number:number|null})=>p.status!=="confirmed"||!Number.isInteger(p.winner_number)))return null;
  return {id:raffle.id,slug:raffle.slug,title:raffle.title,ticket_count:raffle.ticket_count,draw_at:raffle.draw_at,is_test:raffle.is_test,
    winners:prizes.data.map((p:Winner)=>({ordinal:p.ordinal,title:p.title,winner_number:p.winner_number}))};
}
