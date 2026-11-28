import Link from "next/link";
import {redirect} from "next/navigation";
import {AdminShell} from "@/components/admin-shell";
import {adminDb} from "@/lib/neon-db";
import {currentAdmin} from "@/lib/auth";
import {demoMode} from "@/lib/format";
import {demoRaffles} from "@/lib/demo";
import type {Raffle,LiveDraw} from "@/lib/types";
import {ArrowRight,PlayCircle,Trophy} from "lucide-react";
export const dynamic="force-dynamic";
export default async function SorteosPage(){
 const isDemo=demoMode();
 if(!isDemo&&!(await currentAdmin()))redirect("/admin/login");
 const db=adminDb();
 const [raffles,draws,prizes]=isDemo?[demoRaffles,[] as LiveDraw[],[] as Array<{raffle_id:string;status:string}>]:
  await Promise.all([
   db.from("raffles").select("*").order("created_at",{ascending:false}).then(r=>{if(r.error)throw r.error;return r.data as Raffle[]}),
   db.from("raffle_live_draws").select("raffle_id,status").then(r=>{if(r.error)throw r.error;return r.data as LiveDraw[]}),
   db.from("raffle_prizes").select("raffle_id,status").then(r=>{if(r.error)throw r.error;return r.data as Array<{raffle_id:string;status:string}>})
  ]);
 return <AdminShell title="Sorteos y resultados" description="Un único sorteo por bono, con varios premios consecutivos y ganadores diferentes." isDemo={isDemo}>
  <div className="admin-raffle-grid">
   {raffles.filter(raffle=>raffle.mode!=="sale").map(raffle=>{
    const draw=draws.find(x=>x.raffle_id===raffle.id);
    const items=prizes.filter(x=>x.raffle_id===raffle.id);
    const prizeCount=items.length||1;
    const confirmed=items.filter(x=>x.status==="confirmed").length;
    return <article className="panel managed-raffle" key={raffle.id}>
     <div className="managed-raffle-top"><div className="raffle-tile-icon"><Trophy size={26}/></div>
      <span className={"status-badge "+(draw?.status==="confirmed"?"published":"draft")}>
       {draw?.status==="confirmed"?"Finalizado":draw?"En curso":"Sin sortear"}
      </span></div>
     <h2>{raffle.title}</h2>{raffle.is_test&&<p className="draw-simulation-label">PRUEBA · SIMULACIÓN</p>}<p>{raffle.ticket_count} números emitidos · {prizeCount} {prizeCount===1?"premio":"premios"}</p>
     <div className="managed-row"><span>Premios confirmados</span><strong>{confirmed} / {prizeCount}</strong></div>
     <div className="managed-row"><span>Estado del bono</span>
      <strong>{raffle.status==="draft"?"Borrador":raffle.status==="published"?"Publicada":"Cerrada"}</strong></div>
     <div className="managed-raffle-actions">
      <Link className="outline-button" href={"/admin/sorteos/"+raffle.id}>{draw?.status==="confirmed"?"Ver resultados":
       draw?(raffle.is_test?"Continuar simulación":"Continuar sorteo"):(raffle.is_test?"Simular sorteo":"Abrir sorteo")} <ArrowRight size={15}/></Link>
      {raffle.status==="draft"&&<Link className="outline-button" href={"/admin/rifas/"+raffle.id+"#premios"}>Configurar premios</Link>}
     </div>
    </article>;
   })}
   {!raffles.length&&<div className="panel form-panel"><PlayCircle size={34}/><h2>Todavía no hay bonos</h2>
    <p>Creá un bono para definir los premios y realizar el sorteo.</p>
    <Link className="primary-button" href="/admin/rifas/nueva">Nuevo bono <ArrowRight size={16}/></Link></div>}
  </div>
 </AdminShell>;
}
