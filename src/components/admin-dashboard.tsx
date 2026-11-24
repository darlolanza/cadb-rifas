import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, CircleDollarSign, Clock3, Download, Plus, Ticket, TrendingUp, Users } from "lucide-react";
import type { Raffle, Reservation, Ticket as TicketType } from "@/lib/types";
import { aggregate } from "@/lib/data";
import { dateAR, formatNumber, money } from "@/lib/format";
import { SalesChart, Segments } from "@/components/charts";
export function AdminDashboard({raffles,reservations,tickets}:{raffles:Raffle[];reservations:Reservation[];tickets:Array<TicketType & {raffle_id:string}>}){
  const stats=aggregate(raffles,reservations,tickets);
  const pending=reservations.filter(r=>r.status==="pending").slice(0,5);
  const metrics=[{label:"Recaudación confirmada",value:money(stats.revenue),sub:"Transferencias verificadas",icon:CircleDollarSign},
    {label:"Números vendidos",value:formatNumber(stats.sold),sub:`de ${formatNumber(stats.total)} emitidos`,icon:Ticket},
    {label:"Reservas pendientes",value:formatNumber(stats.pending),sub:`${stats.reserved} números apartados`,icon:Clock3},
    {label:"Compradores únicos",value:formatNumber(stats.uniqueBuyers),sub:"Con pago confirmado",icon:Users}];
  return <><div className="metrics-grid">{metrics.map((m,i)=><div className="metric-card" key={m.label}><div className="metric-top"><span>{m.label}</span><m.icon size={19}/></div><strong>{m.value}</strong><div className="metric-bottom">{m.sub}<span>0{i+1}</span></div></div>)}</div>
    <div className="analytics-grid"><section className="panel main-chart"><div className="panel-title"><div><span className="eyebrow muted">ANÁLISIS DE RECAUDACIÓN</span><h2>Evolución de ventas</h2></div><span className="panel-chip">Últimos 14 días</span></div><SalesChart days={stats.days}/></section>
      <section className="panel status-panel"><div className="panel-title"><div><span className="eyebrow muted">EMISIÓN TOTAL</span><h2>Estado de números</h2></div><Ticket size={18}/></div><div className="status-hero"><strong>{Math.round((stats.sold / Math.max(stats.total,1))*100)}%</strong><small>vendido</small></div><Segments sold={stats.sold} reserved={stats.reserved} available={stats.total-stats.sold-stats.reserved}/></section></div>
    <div className="admin-lower-grid"><section className="panel"><div className="panel-title"><div><span className="eyebrow muted">GESTIÓN DE CAMPAÑAS</span><h2>Mis rifas</h2></div><Link href="/admin/rifas" className="text-action">Ver todas <ArrowRight size={16}/></Link></div>
      <div className="admin-raffle-list">{raffles.length?raffles.slice(0,4).map(r=>{const sold=tickets.filter(t=>t.raffle_id===r.id&&t.status==="sold").length;return <div className="admin-raffle-row" key={r.id}><div className="list-avatar"><Ticket size={19}/></div><div className="list-row-main"><strong>{r.title}</strong><span>{sold} de {r.ticket_count} números vendidos</span><div className="progress thin-progress"><i style={{width:`${sold/r.ticket_count*100}%`}}/></div></div><span className={`status-badge ${r.status}`}>{r.status==="published"?"Activa":r.status==="draft"?"Borrador":"Finalizada"}</span></div>}):<p className="table-empty">Todavía no creaste bonos.</p>}</div></section>
      <section className="panel"><div className="panel-title"><div><span className="eyebrow muted">A REVISAR</span><h2>Últimas reservas</h2></div><Link href="/admin/ventas?estado=pending" className="text-action">Gestionar <ArrowRight size={16}/></Link></div>
      <div className="recent-list">{pending.length?pending.map(r=><div className="recent-row" key={r.id}><div className="initial-avatar">{r.buyer_name.split(" ").map(x=>x[0]).slice(0,2).join("")}</div><div><strong>{r.buyer_name}</strong><span>{r.numbers.length} {r.numbers.length===1?"número":"números"} · {r.receipt_path?"Con comprobante":"Sin comprobante"}</span></div><strong>{money(r.amount_cents)}</strong></div>):<p className="table-empty">Sin reservas pendientes.</p>}</div></section></div>
  </>;
}
