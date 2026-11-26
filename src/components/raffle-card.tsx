import Link from "next/link";
import { ArrowUpRight, Ticket, Trophy } from "lucide-react";
import type { Raffle } from "@/lib/types";
import { dateAR, money } from "@/lib/format";
export function RaffleCard({raffle, sold=0}: {raffle:Raffle; sold?:number}) {
  return <Link href={`/r/${raffle.slug}`} className="raffle-card">
    <div className="raffle-card-art">
      {raffle.is_test&&<span aria-label="Campaña de prueba" style={{position:"absolute",top:23,right:-42,width:160,transform:"rotate(45deg)",background:"#b91c1c",color:"#fff",textAlign:"center",fontSize:11,fontWeight:800,letterSpacing:".1em",padding:"6px 0",lineHeight:1.2,zIndex:5,pointerEvents:"none",boxShadow:"0 2px 4px #0002"}}>PRUEBA</span>}
      {raffle.image_url ? <img src={raffle.image_url} alt={`${raffle.mode==="sale"?"Producto":"Premio"} de ${raffle.title}`} /> : <div className="abstract-ball"><div className="abstract-lines"/></div>}
      <span className="art-tag">{raffle.mode==="sale"?(raffle.status==="closed"?"VENTA FINALIZADA":"VENTA SOLIDARIA"):(raffle.status==="closed"?"BONO FINALIZADO":"BONO CONTRIBUCIÓN")}</span>
      <span className="art-go"><ArrowUpRight size={22}/></span>
    </div>
    <div className="raffle-card-body">
      <div className="eyebrow muted">{raffle.mode==="sale"?<Ticket size={13}/>:<Trophy size={13}/>} {raffle.prize}</div>
      <h3>{raffle.title}</h3>{raffle.is_test&&<small style={{display:"block",color:"#b91c1c",fontWeight:700,marginBottom:6}}>No realizar transferencias reales</small>}
      <p>{raffle.is_test?raffle.summary.replace(/^PRUEBA SIN FUNCIONAMIENTO REAL\s*/i,""):raffle.summary}</p>
      <div className="progress-meta"><span>{sold} vendidos</span><span>{raffle.ticket_count} {raffle.mode==="sale"?"unidades":"números"}</span></div>
      <div className="progress"><i style={{width: `${Math.min(100,sold / raffle.ticket_count*100)}%`}}/></div>
      <div className="raffle-bottom"><div><small>{raffle.mode==="sale"?"POR UNIDAD":"POR NÚMERO"}</small><strong>{money(raffle.price_cents)}</strong></div><span className="view-cta">{raffle.status==="closed"?(raffle.mode==="sale"?"Ver producto":"Ver resultados"):(raffle.mode==="sale"?"Comprar":"Participar")} <ArrowUpRight size={16}/></span></div>
      <div className="date-under">{raffle.mode==="sale"?"Retiro: según instrucciones de la campaña":`Sorteo: ${dateAR(raffle.draw_at)}`}</div>
    </div>
  </Link>;
}
