import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { adminDb } from "@/lib/neon-db";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";
import { demoRaffles } from "@/lib/demo";
import { padded } from "@/lib/format";
import type { Raffle, RaffleDraw } from "@/lib/types";
import { ArrowRight, Trophy } from "lucide-react";
export const dynamic="force-dynamic";
export default async function SorteosPage(){
  const isDemo=demoMode();
  if(!isDemo&&!(await currentAdmin()))redirect("/admin/login");
  const db=adminDb();
  const [raffles,draws]=isDemo?[demoRaffles,[] as RaffleDraw[]]:await Promise.all([
    db.from("raffles").select("*").order("created_at",{ascending:false}).then(r=>{if(r.error)throw r.error;return r.data as Raffle[];}),
    db.from("raffle_draws").select("*").then(r=>{if(r.error)throw r.error;return r.data as RaffleDraw[];})
  ]);
  return <AdminShell title="Sorteos y resultados" description="Configurá la fuente oficial, verificá el extracto y publicá resultados auditables." isDemo={isDemo}>
    <div className="admin-raffle-grid">
      {raffles.map(raffle=>{
        const d=draws.find(x=>x.raffle_id===raffle.id);
        return <article className="panel managed-raffle" key={raffle.id}>
          <div className="managed-raffle-top"><div className="raffle-tile-icon"><Trophy size={26}/></div>
            <span className={"status-badge "+(d?.status==="verified"?"published":"draft")}>{d?.status==="verified"?"Verificado":d?"Configurado":"Sin configurar"}</span></div>
          <h2>{raffle.title}</h2><p>{raffle.ticket_count} números · {raffle.status==="draft"?"Borrador":raffle.status==="published"?"Publicada":"Cerrada"}</p>
          {d?.status==="verified"?<div className="managed-row"><span>Número seleccionado</span><strong>{padded(d.winning_ticket!,raffle.ticket_count)}</strong></div>
            :<div className="managed-row"><span>Sorteo oficial</span><strong>{d?.official_draw_id||"A configurar"}</strong></div>}
          <Link className="outline-button" href={"/admin/sorteos/"+raffle.id}>Gestionar sorteo <ArrowRight size={16}/></Link>
        </article>;
      })}
      {!raffles.length&&<div className="panel form-panel"><h2>Todavía no hay rifas</h2><p>Creá primero una rifa de 300 números y guardala como borrador.</p><Link className="primary-button" href="/admin/rifas/nueva">Nueva rifa <ArrowRight size={16}/></Link></div>}
    </div>
  </AdminShell>;
}
