import { ShieldCheck, Trophy } from "lucide-react";
import type { PublicDraw, Raffle } from "@/lib/types";
import { dateAR, padded } from "@/lib/format";
export function PublicDrawSection({raffle,draw}:{raffle:Raffle;draw?:PublicDraw|null}){
  return <section className="public-draw-panel" id="sorteo">
    <div className="eyebrow gold-text"><Trophy size={14}/> SORTEO Y RESULTADOS</div>
    {draw?.status==="confirmed"?<>
      <div className="public-draw-number"><span>RESULTADO CONFIRMADO</span><strong>{padded(draw.winner_number,raffle.ticket_count)}</strong></div>
      <p>Seleccionado entre <strong>{draw.eligible_numbers.length} números vendidos</strong>. Los números reservados y sin vender no participaron.</p>
      <div className="public-draw-verified"><ShieldCheck size={16}/> Sorteo realizado una única vez y confirmado por el administrador.</div>
      <small>Fecha de publicación: {dateAR(draw.confirmed_at)}. El registro está protegido contra repeticiones.</small>
    </>:<>
      <h3>{raffle.status==="closed"?"Sorteo finalizado · Resultado pendiente":"Próximo sorteo"}</h3>
      <p>{dateAR(raffle.draw_at)}</p>
      <p>El resultado se publicará aquí cuando el administrador lo confirme.</p>
      <small>Solo participan números vendidos con pago confirmado. Modalidad digital sujeta a autorización del IPRA.</small>
    </>}
  </section>;
}
