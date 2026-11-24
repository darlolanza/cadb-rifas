import Link from "next/link";
import { ArrowUpRight, Ticket, Trophy } from "lucide-react";
import type { Raffle } from "@/lib/types";
import { dateAR, money } from "@/lib/format";
export function RaffleCard({raffle, sold=0}: {raffle:Raffle; sold?:number}) {
  return <Link href={`/r/${raffle.slug}`} className="raffle-card">
    <div className="raffle-card-art">
      {raffle.image_url ? <img src={raffle.image_url} alt={`Premio de ${raffle.title}`} /> : <div className="abstract-ball"><div className="abstract-lines"/></div>}
      <span className="art-tag">{raffle.status==="closed"?"BONO FINALIZADO":"BONO CONTRIBUCIÓN"}</span>
      <span className="art-go"><ArrowUpRight size={22}/></span>
    </div>
    <div className="raffle-card-body">
      <div className="eyebrow muted"><Trophy size={13}/> {raffle.prize}</div>
      <h3>{raffle.title}</h3>
      <p>{raffle.summary}</p>
      <div className="progress-meta"><span>{sold} vendidos</span><span>{raffle.ticket_count} números</span></div>
      <div className="progress"><i style={{width: `${Math.min(100,sold / raffle.ticket_count*100)}%`}}/></div>
      <div className="raffle-bottom"><div><small>POR NÚMERO</small><strong>{money(raffle.price_cents)}</strong></div><span className="view-cta">{raffle.status==="closed"?"Ver resultados":"Participar"} <ArrowUpRight size={16}/></span></div>
      <div className="date-under">Sorteo: {dateAR(raffle.draw_at)}</div>
    </div>
  </Link>;
}
