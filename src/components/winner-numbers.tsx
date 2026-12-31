import {Trophy} from "lucide-react";
import {BallMark} from "@/components/brand";
import {dateAR,padded} from "@/lib/format";
import type {FinalResults} from "@/lib/final-results";
export function WinnerNumbers({result}:{result:FinalResults}){
  return <section className="winner-board" aria-label="Números ganadores">
    <div className="winner-brand"><BallMark size={54}/><span>Club de Amigos del Basket · Ushuaia</span></div>
    <div className="winner-heading"><Trophy aria-hidden="true" size={28}/><h2>Números ganadores</h2><p>{result.title} · {dateAR(result.draw_at)}{result.is_test?" · Bono de prueba":""}</p></div>
    <ol className="winner-grid">{result.winners.map(w=><li key={w.ordinal}>
      <span>{w.ordinal}º premio</span><strong>{padded(w.winner_number,result.ticket_count)}</strong><p>{w.title}</p>
    </li>)}</ol>
  </section>;
}
