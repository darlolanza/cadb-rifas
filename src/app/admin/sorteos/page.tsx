import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { adminDb } from "@/lib/neon-db";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";
import { demoRaffles } from "@/lib/demo";
import { padded } from "@/lib/format";
import type { Raffle, LiveDraw } from "@/lib/types";
import { ArrowRight, PlayCircle, Trophy } from "lucide-react";
export const dynamic="force-dynamic";
export default async function SorteosPage(){
  const isDemo=demoMode();
  if(!isDemo&&!(await currentAdmin()))redirect("/admin/login");
  const db=adminDb();
  const [raffles,draws]=isDemo?[demoRaffles,[] as LiveDraw[]]:await Promise.all([
    db.from("raffles").select("*").order("created_at",{ascending:false}).then(r=>{if(r.error)throw r.error;return r.data as Raffle[];}),
    db.from("raffle_live_draws").select("*").then(r=>{if(r.error)throw r.error;return r.data as LiveDraw[];})
  ]);
  return <AdminShell title="Sorteos y resultados" description="Pantalla en vivo: sorteo único entre números vendidos y publicación después de confirmar." isDemo={isDemo}>
    <div className="admin-raffle-grid">
      {raffles.map(raffle=>{
        const d=draws.find(x=>x.raffle_id===raffle.id);
        return <article className="panel managed-raffle" key={raffle.id}>
          <div className="managed-raffle-top"><div className="raffle-tile-icon"><Trophy size={26}/></div>
            <span className={"status-badge "+(d?.status==="confirmed"?"published":"draft")}>{d?.status==="confirmed"?"Resultado publicado":d?"Iniciado · pendiente":"Sin sortear"}</span></div>
          <h2>{raffle.title}</h2><p>{raffle.ticket_count} números emitidos · {raffle.status==="draft"?"Borrador":raffle.status==="published"?"Publicada":"Cerrada"}</p>
          {d?.status==="confirmed"?<div className="managed-row"><span>Ganador</span><strong>{padded(d.winner_number!,raffle.ticket_count)}</strong></div>
            :<div className="managed-row"><span>Números que participan</span><strong>{d?d.eligible_numbers.length:"Solo los vendidos"}</strong></div>}
          <Link className="outline-button" href={"/admin/sorteos/"+raffle.id}>{d?.status==="confirmed"?"Ver acta":d?"Continuar sorteo":"Abrir pantalla de sorteo"} <ArrowRight size={16}/></Link>
        </article>;
      })}
      {!raffles.length&&<div className="panel form-panel"><PlayCircle size={34}/><h2>Todavía no hay rifas</h2><p>Creá tu primera rifa de 300 números para comenzar.</p><Link className="primary-button" href="/admin/rifas/nueva">Nueva rifa <ArrowRight size={16}/></Link></div>}
    </div>
  </AdminShell>;
}
