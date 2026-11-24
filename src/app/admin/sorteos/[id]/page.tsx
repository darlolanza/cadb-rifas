import { notFound,redirect } from "next/navigation";
import { LiveDrawStage } from "@/components/live-draw-stage";
import { currentAdmin } from "@/lib/auth";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { demoRaffles,demoTickets } from "@/lib/demo";
import type { Raffle,LiveDraw } from "@/lib/types";
export const dynamic="force-dynamic";
export default async function SorteoEnVivo({params}:{params:Promise<{id:string}>}){
  const isDemo=demoMode();
  if(!isDemo && !(await currentAdmin()))redirect("/admin/login");
  const {id}=await params;
  const db=adminDb();
  const {data:raffle,error}=isDemo
    ? {data:demoRaffles.find(x=>x.id===id)||null,error:null}
    : await db.from("raffles").select("*").eq("id",id).maybeSingle();
  if(error||!raffle)notFound();
  const [drawResponse,soldResponse,reservedResponse]=isDemo?
    [{data:null,error:null},{data:demoTickets(raffle as Raffle).filter(t=>t.status==="sold"),error:null},
      {data:demoTickets(raffle as Raffle).filter(t=>t.status==="reserved"),error:null}]:
    await Promise.all([
      db.from("raffle_live_draws").select("*").eq("raffle_id",id).maybeSingle(),
      db.from("tickets").select("number").eq("raffle_id",id).eq("status","sold"),
      db.from("tickets").select("number").eq("raffle_id",id).eq("status","reserved")
    ]);
  if(drawResponse.error||soldResponse.error||reservedResponse.error)throw new Error("No se pudo consultar el estado del sorteo");
  const actual=drawResponse.data as LiveDraw|null;
  const safe=actual?{...actual,winner_number:actual.status==="confirmed"?actual.winner_number:null,entropy_hex:undefined}:null;
  return <LiveDrawStage isDemo={isDemo} raffle={raffle as Raffle} draw={safe}
    soldCount={(soldResponse.data||[]).length} reservedCount={(reservedResponse.data||[]).length}/>;
}
