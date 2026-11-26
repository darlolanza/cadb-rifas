"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ClipboardCheck, ExternalLink, Plus, Ticket, Trophy } from "lucide-react";
import type { Raffle, Ticket as TicketType } from "@/lib/types";
import { money } from "@/lib/format";
export function RafflesManager({raffles,tickets,draws=[],isDemo}:{raffles:Raffle[];tickets:Array<TicketType&{raffle_id:string}>;draws?:Array<{raffle_id:string;status:"started"|"confirmed"}>;isDemo:boolean}){
  const router=useRouter();const [busy,setBusy]=useState("");const [error,setError]=useState("");
  async function update(id:string,action:"publish"|"close"|"draft"){
    if(!window.confirm(action==="publish"?"¿Publicar este bono y habilitar reservas? Verificá antes que tenga autorización legal.":action==="close"?"¿Cerrar este bono? Se dejarán de aceptar reservas nuevas.":"¿Volver el bono a borrador?"))return;
    setBusy(id);setError("");
    try{const response=await fetch(`/api/admin/rifas/${id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});const data=await response.json();if(!response.ok)throw new Error(data.error);router.refresh();}catch(e){setError(e instanceof Error?e.message:"Error");}finally{setBusy("");}
  }
  return <><div className="admin-raffle-grid">{raffles.map(r=>{
    const liveDraw=draws.find(d=>d.raffle_id===r.id);
    const sold=tickets.filter(t=>t.raffle_id===r.id&&t.status==="sold").length;
    const reserved=tickets.filter(t=>t.raffle_id===r.id&&t.status==="reserved").length;
    return <article className={`panel managed-raffle${r.is_test?" managed-raffle-test":""}`} key={r.id}>{r.is_test&&<div className="test-ribbon" aria-label="Campaña de prueba">PRUEBA</div>}<div className="managed-raffle-top"><div className="raffle-tile-icon"><Ticket size={26}/></div><span className={`status-badge ${r.status}`}>{r.status==="draft"?"Borrador":r.status==="published"?"Publicada":"Cerrada"}</span></div>
      <h2>{r.title}</h2>{r.is_test&&<p className="test-campaign-note"><strong>⚠ CAMPAÑA DE PRUEBA</strong></p>}<p>{r.summary}</p>
      <div className="managed-raffle-numbers"><div><strong>{sold}</strong><span>Vendidos</span></div><div><strong>{reserved}</strong><span>Reservados</span></div><div><strong>{r.ticket_count-sold-reserved}</strong><span>Disponibles</span></div></div>
      <div className="progress"><i style={{width:`${sold/r.ticket_count*100}%`}}/></div>
      <div className="managed-row"><span>{r.mode==="sale"?"Precio por unidad":"Precio por número"}</span><strong>{money(r.price_cents)}</strong></div><div className="managed-row"><span>{r.mode==="sale"?"Stock":"Emisión"}</span><strong>{r.ticket_count} {r.mode==="sale"?"unidades":"números"}</strong></div>
      <div className={`managed-raffle-actions${r.mode==="sale"?" managed-sale-actions":""}`}><Link href={`/admin/rifas/${r.id}`} className="outline-button">Editar / detalles</Link>{r.mode!=="sale"&&<Link href={`/admin/sorteos/${r.id}`} className="outline-button">Pantalla de sorteo <Trophy size={14}/></Link>}<Link href={`/r/${r.slug}`} className="outline-button open-public-button" target="_blank" rel="noopener noreferrer" aria-label="Abrir bono" title="Abrir bono"><ExternalLink size={16}/></Link></div>
      {r.status==="draft"&&<button disabled={busy===r.id||isDemo} className="wide action-publish" onClick={()=>update(r.id,"publish")}>Publicar bono <ArrowUpRight size={16}/></button>}
      {r.status==="published"&&<button disabled={busy===r.id||isDemo} className="wide action-close" onClick={()=>update(r.id,"close")}>Cerrar bono</button>}
      {r.status==="closed"&&!liveDraw&&<button disabled={busy===r.id||isDemo} className="wide action-close" onClick={()=>update(r.id,"draft")}>Pasar a borrador</button>}
      {liveDraw&&<div className="draw-note"><Trophy size={15}/> {liveDraw.status==="confirmed"?"Sorteo realizado y resultado publicado.":"Sorteo iniciado: el resultado quedó guardado."} No se puede volver a sortear.</div>}
    </article>;
  })}
  <Link href="/admin/rifas/nueva" className="new-raffle-tile"><Plus size={38}/><strong>Crear nuevo bono</strong><span>Definí premios o productos, cantidades y condiciones.</span></Link></div>{error&&<div className="alert error">{error}</div>}
  <style>{`
.managed-raffle{position:relative;min-width:0;overflow:hidden}
.managed-raffle-test .managed-raffle-top{padding-right:66px}
.managed-raffle .test-ribbon{position:absolute;top:23px;right:-42px;width:160px;transform:rotate(45deg);background:#b91c1c;color:#fff;text-align:center;font-size:11px;font-weight:800;letter-spacing:.1em;padding:6px 0;line-height:1.2;z-index:2;pointer-events:none;box-shadow:0 2px 4px #0002}
.managed-raffle>p.test-campaign-note{min-height:0;margin:0 0 9px;color:#b91c1c;font-size:11px;line-height:1.4}
.managed-raffle .managed-raffle-actions{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 44px;gap:8px;align-items:stretch;min-width:0}
.managed-raffle .managed-sale-actions{grid-template-columns:minmax(0,1fr) 44px}
.managed-raffle-actions .outline-button{min-width:0;width:100%;min-height:44px;padding:9px 6px;white-space:normal;text-align:center;line-height:1.25;gap:5px;overflow-wrap:anywhere;box-sizing:border-box}
.managed-raffle-actions .outline-button svg{flex-shrink:0}
.managed-raffle-actions .open-public-button{padding:0;width:44px}
@media(max-width:380px){.managed-raffle .managed-raffle-actions:not(.managed-sale-actions){grid-template-columns:minmax(0,1fr) 44px}.managed-raffle-actions:not(.managed-sale-actions) .outline-button:first-child{grid-column:1/-1}}
`}</style></>;
}
