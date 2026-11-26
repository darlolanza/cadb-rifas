import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { SalesChart, Segments } from "@/components/charts";
import { aggregate, getAdminData } from "@/lib/data";
import { currentAdmin } from "@/lib/auth";
import { demoMode, money, formatNumber } from "@/lib/format";
export const dynamic="force-dynamic";
export default async function AnalyticsPage(){
  if(!demoMode() && !(await currentAdmin()))redirect("/admin/login");
  const {raffles,reservations,tickets}=await getAdminData();const stats=aggregate(raffles,reservations,tickets);
  return <AdminShell isDemo={demoMode()} title="Analíticas" description="Rendimiento de campañas, ventas y participación.">
    <div className="analytics-summaries"><div className="panel"><span className="eyebrow muted">TICKET PROMEDIO</span><strong>{money(stats.average)}</strong><p>Promedio por operación confirmada.</p></div><div className="panel"><span className="eyebrow muted">COMPRADORES ÚNICOS</span><strong>{formatNumber(stats.uniqueBuyers)}</strong><p>Personas con al menos una compra confirmada.</p></div><div className="panel"><span className="eyebrow muted">RESERVAS EN REVISIÓN</span><strong>{stats.pending}</strong><p>No se contabilizan como recaudación.</p></div></div>
    <section className="panel wide-panel"><div className="panel-title"><div><span className="eyebrow muted">ÚLTIMOS 14 DÍAS</span><h2>Ingresos confirmados por día</h2></div></div><SalesChart days={stats.days}/></section>
    <div className="analytics-grid small-gap"><section className="panel"><div className="panel-title"><div><span className="eyebrow muted">ESTADO DE EMISIÓN</span><h2>Distribución de números</h2></div></div><Segments sold={stats.sold} reserved={stats.reserved} available={stats.total-stats.sold-stats.reserved}/></section>
    <section className="panel"><div className="panel-title"><div><span className="eyebrow muted">COMPARATIVA</span><h2>Rendimiento por bono</h2></div></div>
    {raffles.some(r=>!r.is_test)?raffles.filter(r=>!r.is_test).map(r=>{const sold=tickets.filter(t=>t.raffle_id===r.id&&t.status==="sold").length;const rev=reservations.filter(x=>x.raffle_id===r.id&&x.status==="confirmed").reduce((s,x)=>s+x.amount_cents,0);return <div key={r.id} className="comparison-row"><div><strong>{r.title}</strong><span>{money(rev)} · {sold} números</span></div><div className="progress thin-progress"><i style={{width:`${sold/r.ticket_count*100}%`}}/></div></div>}):<p className="table-empty">No hay campañas.</p>}</section></div>
  </AdminShell>;
}
