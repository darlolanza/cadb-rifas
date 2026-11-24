import { ExternalLink, ShieldCheck, Trophy } from "lucide-react";
import type { PublicDraw, Raffle, Ticket } from "@/lib/types";
import { dateAR, padded } from "@/lib/format";
import { DRAW_RULE_300_TEXT } from "@/lib/draw-rule.mjs";
export function PublicDrawSection({raffle,draw,tickets}:{raffle:Raffle;draw?:PublicDraw|null;tickets:Ticket[]}){
  const verified=draw?.status==="verified"&&draw.winning_ticket!==null;
  const winnerSold=verified&&tickets.some(t=>t.number===draw.winning_ticket&&t.status==="sold");
  return <section className="draw-public" id="sorteo">
    <div className="section-kicker"><span/> SORTEO Y RESULTADOS</div>
    <div className="draw-public-heading"><div><h2>Un sorteo verificable.</h2><p>El Club no elige números ganadores: el resultado se obtiene de un extracto oficial y se verifica antes de publicarlo.</p></div><Trophy size={30}/></div>
    <div className="draw-public-facts">
      <div><small>Organismo</small><strong>{draw?.provider||"A definir según autorización"}</strong></div>
      <div><small>Modalidad</small><strong>{draw?.modality||"Pendiente de aprobación"}</strong></div>
      <div><small>Fecha prevista</small><strong>{dateAR(raffle.draw_at)}</strong></div>
      <div><small>Sorteo oficial N.º</small><strong>{draw?.official_draw_id||"A confirmar"}</strong></div>
    </div>
    {draw?.rule_code==="lotba300_v1"&&raffle.ticket_count===300&&<div className="draw-public-rule">
      <strong>¿Cómo se obtiene el número?</strong><p>{DRAW_RULE_300_TEXT}</p>
    </div>}
    {verified?<div className="draw-public-result">
      <div><span className="eyebrow muted"><ShieldCheck size={14}/> RESULTADO OFICIAL VERIFICADO</span>
        <strong>{padded(draw.winning_ticket!,raffle.ticket_count)}</strong>
        <p>Posición {draw.picked_position}, número de quiniela {draw.picked_lottery_number}.</p></div>
      <div><strong>{winnerSold?"Número vendido":"Número no adjudicado"}</strong>
        <p>{winnerSold?"La adjudicación del premio se realizará conforme a las bases aprobadas.":"Este número no registra una venta confirmada. La resolución se hará conforme a las bases autorizadas; no se asigna automáticamente otro ganador."}</p>
        <a className="outline-button" href={draw.official_result_url} target="_blank" rel="noopener noreferrer">Consultar extracto oficial <ExternalLink size={14}/></a></div>
    </div>:<div className="draw-note"><ShieldCheck size={16}/> Resultado pendiente de verificación y publicación. La regla debe estar aprobada por la autoridad competente antes de vender números.</div>}
  </section>;
}
