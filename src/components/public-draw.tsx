import {CheckCircle2,Clock3,ShieldCheck,Trophy} from "lucide-react";
import type {PublicPrize,Raffle} from "@/lib/types";
import {dateAR,padded} from "@/lib/format";
export function PublicDrawSection({raffle,prizes=[]}:{raffle:Raffle;prizes?:PublicPrize[]}){
 const confirmed=prizes.filter(p=>p.status==="confirmed");
 const complete=prizes.length>0&&confirmed.length===prizes.length;
 return <section className="public-draw-panel" id="sorteo">
  <div className="eyebrow gold-text"><Trophy size={14}/> SORTEO Y RESULTADOS</div>
  <h3>{complete?"Sorteo finalizado":raffle.status==="closed"?"Resultados del sorteo":"Premios del bono"}</h3>
  <p className="public-draw-lead">
   {complete?"Todos los premios tienen un número ganador confirmado.":
    raffle.status==="closed"?"Los ganadores se publican a medida que el administrador confirma cada premio.":
    "Los números ganadores se publicarán aquí luego del sorteo."}
  </p>
  <div className="public-prize-list">
   {prizes.map(prize=><div className={"public-prize-item "+(prize.status==="confirmed"?"won":"waiting")} key={prize.ordinal}>
    <span className="public-prize-rank">{prize.ordinal}º</span>
    <div className="public-prize-info">{prize.image_url&&<img className="public-result-prize-photo" src={prize.image_url} alt="" loading="lazy" width={56} height={56}/>}<strong>{prize.title}</strong>{prize.description&&<small>{prize.description}</small>}
      <span>{prize.status==="confirmed"?"Resultado confirmado":"Pendiente de resultado"}</span></div>
    <div className="public-prize-winner">{prize.status==="confirmed"&&prize.winner_number!==null?
      <><CheckCircle2 size={13}/>{padded(prize.winner_number,raffle.ticket_count)}</>:
      <Clock3 size={15}/>}</div>
   </div>)}
  </div>
  {!prizes.length&&<p>Los premios se publicarán cuando se defina el sorteo.</p>}
  {confirmed.length>0&&<div className="public-draw-verified"><ShieldCheck size={16}/>
    {confirmed.length} de {prizes.length} {prizes.length===1?"premio confirmado":"premios confirmados"} · Resultados registrados en Neon</div>}
  <small>Sorteo previsto: {dateAR(raffle.draw_at)}. Solo participan números vendidos con pago confirmado. Los números ganadores no se repiten.</small>
 </section>;
}
