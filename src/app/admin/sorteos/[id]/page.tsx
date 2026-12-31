import {notFound,redirect} from "next/navigation";
import {LiveDrawStage} from "@/components/live-draw-stage";
import {currentAdmin} from "@/lib/auth";
import {adminDb} from "@/lib/neon-db";
import {demoMode} from "@/lib/format";
import {demoRaffles,demoTickets} from "@/lib/demo";
import type {Raffle,DrawStagePrize,DrawStageSession} from "@/lib/types";
export const dynamic="force-dynamic";
export default async function SorteoEnVivo({params}:{params:Promise<{id:string}>}){
 const isDemo=demoMode();
 if(!isDemo&&!(await currentAdmin()))redirect("/admin/login");
 const {id}=await params;const db=adminDb();
 const {data:raffle,error}=isDemo
  ?{data:demoRaffles.find(r=>r.id===id)||null,error:null}
  :await db.from("raffles").select("*").eq("id",id).maybeSingle();
 if(error||!raffle||raffle.mode==="sale")notFound();
 const [draw,sold,reserved,prizeRows]=isDemo?[
  {data:null,error:null},
  {data:demoTickets(raffle as Raffle).filter(t=>t.status==="sold"),error:null},
  {data:demoTickets(raffle as Raffle).filter(t=>t.status==="reserved"),error:null},
  {data:[{ordinal:1,title:raffle.prize,description:"",status:"pending",winner_number:null,confirmed_at:null}],error:null}
 ]:await Promise.all([
  db.from("raffle_live_draws").select("status,eligible_numbers,started_at,confirmed_at").eq("raffle_id",id).maybeSingle(),
  db.from("tickets").select("number").eq("raffle_id",id).eq("status","sold"),
  db.from("tickets").select("number").eq("raffle_id",id).eq("status","reserved"),
  db.from("raffle_prizes").select("ordinal,title,description,status,winner_number,confirmed_at").eq("raffle_id",id).order("ordinal",{ascending:true})
 ]);
 if(draw.error||sold.error||reserved.error||prizeRows.error)throw new Error("No se pudo consultar el sorteo");
 // No enviar resultados ocultos en el HTML ni en la respuesta de los endpoints.
 const prizes:DrawStagePrize[]=(prizeRows.data||[]).map((p:any)=>({
  ordinal:p.ordinal,title:p.title,description:p.description,status:p.status,
  winner_number:p.status==="pending"?null:p.winner_number,
  confirmed_at:p.status==="confirmed"?p.confirmed_at:null
 }));
 if(!isDemo&&draw.data?.status==="confirmed"&&prizes.length>0&&prizes.every(p=>p.status==="confirmed"))redirect("/admin/sorteos/"+id+"/resultados");
 return <LiveDrawStage raffle={raffle as Raffle} initialSession={draw.data as DrawStageSession|null}
  initialPrizes={prizes} soldCount={(sold.data||[]).length}
  reservedCount={(reserved.data||[]).length} isDemo={isDemo}/>;
}
