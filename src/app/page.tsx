import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Clock3, Heart, ShieldCheck, Ticket, Trophy } from "lucide-react";
import { BallMark } from "@/components/brand";
import { RaffleCard } from "@/components/raffle-card";
import { getPublished } from "@/lib/data";
import { demoMode } from "@/lib/format";
import { demoTickets } from "@/lib/demo";
import { adminDb } from "@/lib/neon-db";
export const dynamic = "force-dynamic";

type RecentResult = {
  id: string;
  raffleSlug: string;
  raffleTitle: string;
  drawDate: string | null;
  confirmedAt: string;
  prizeOrdinal: number;
  prizeTitle: string;
  winningNumber: number;
  digits: number;
};

function resultDate(value: string | null): string {
  if (!value) return "Fecha a confirmar";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha a confirmar";
  return date.toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit", month: "2-digit", year: "numeric"
  });
}
export default async function HomePage() {
  const raffles = await getPublished();
  const solds: Record<string,number> = {};
  let recentResults: RecentResult[] = [];
  if (demoMode()) raffles.forEach(r => solds[r.id] = demoTickets(r).filter(t=>t.status==="sold").length);
  else {
    // Neon usa un adaptador de consultas propio; no soporta joins ni los modificadores de PostgREST.
    // Leemos únicamente los tres últimos premios ya confirmados, nunca los resultados ocultos.
    const [{data: soldRows}, {data: prizeRows, error: prizesError}] = await Promise.all([
      adminDb().from("tickets").select("raffle_id").eq("status","sold"),
      adminDb().from("raffle_prizes")
        .select("id,raffle_id,ordinal,title,winner_number,confirmed_at")
        .eq("status","confirmed")
        .order("confirmed_at",{ascending:false})
        .range(0,2)
    ]);
    (soldRows || []).forEach((t:{raffle_id:string})=>solds[t.raffle_id]=(solds[t.raffle_id] || 0) + 1);
    if (prizesError) {
      console.error("No se pudieron cargar los resultados recientes:", prizesError.message);
    } else {
      const byId = new Map(raffles.map(r => [r.id,r]));
      recentResults = (prizeRows || []).flatMap((prize:{
        id:string;raffle_id:string;ordinal:number;title:string;
        winner_number:number|null;confirmed_at:string|null;
      }) => {
        const raffle = byId.get(prize.raffle_id);
        if (!raffle || prize.winner_number===null || !prize.confirmed_at) return [];
        return [{
          id:prize.id,raffleSlug:raffle.slug,raffleTitle:raffle.title,
          drawDate:raffle.draw_at,confirmedAt:prize.confirmed_at,
          prizeOrdinal:prize.ordinal,prizeTitle:prize.title,
          winningNumber:prize.winner_number,digits:String(raffle.ticket_count).length
        }];
      });
    }
  }
  return <main><section className="home-hero"><div className="container hero-inner"><div className="home-hero-text">
    <div className="hero-eyebrow"><span className="round-pulse"/> RIFAS OFICIALES DEL CLUB</div>
    <h1>La pasión nos<br/>une. <em>Tu ayuda<br/>nos impulsa.</em></h1>
    <p>Participá de nuestras rifas solidarias y ayudanos a seguir construyendo un club que crece con cada uno de nosotros.</p>
    <div className="hero-actions"><Link href="/#rifas" className="primary-button">Ver rifas disponibles <ArrowUpRight size={18}/></Link><span><ShieldCheck size={16}/> Aporte directo al Club</span></div>
    <div className="hero-bottom-line"><span>54°48′ S / 68°18′ O</span><span>USHUAIA · ARGENTINA</span></div>
  </div><div className="hero-visual">
    <section className="hero-results-panel" aria-labelledby="hero-results-title">
      <div className="hero-results-head">
        <div><span className="hero-results-eyebrow"><span className="hero-results-dot"/> RESULTADOS CONFIRMADOS</span>
          <h2 id="hero-results-title">Últimos sorteos<span className="hero-results-period">.</span></h2>
        </div>
        <span className="hero-results-count">{String(recentResults.length).padStart(2,"0")} / 03</span>
      </div>
      <div className="hero-results-scroll" role="region" aria-label="Últimos tres premios sorteados" tabIndex={recentResults.length ? 0 : -1}>
        {recentResults.length ? recentResults.map(result =>
          <Link href={`/r/${result.raffleSlug}#sorteo`} className="hero-result-card" key={result.id}
            aria-label={`${result.prizeOrdinal}.º premio, ${result.prizeTitle}, número ${String(result.winningNumber).padStart(result.digits,"0")}. Ver resultados de ${result.raffleTitle}`}>
            <div className="hero-result-info">
              <div className="hero-result-meta">
                <span>{resultDate(result.drawDate || result.confirmedAt)}</span>
                <span>{result.prizeOrdinal}.º premio</span>
              </div>
              <strong className="hero-result-title">{result.prizeTitle}</strong>
              <small className="hero-result-raffle">{result.raffleTitle}</small>
            </div>
            <div className="hero-result-winning">
              <small>NÚMERO</small>
              <strong>{String(result.winningNumber).padStart(result.digits,"0")}</strong>
            </div>
          </Link>
        ) : <div className="hero-results-empty">
          <Clock3 size={19} aria-hidden="true"/>
          <div><strong>Próximamente, los ganadores.</strong>
            <p>Los últimos tres premios confirmados aparecerán acá.</p></div>
        </div>}
      </div>
    </section>
    <div className="hero-visual-art" aria-hidden="true">
      <div className="court-line court-one"/><div className="court-line court-two"/><div className="court-line court-three"/>
      <div className="hero-ball"><div className="hero-ball-lines"/></div>
      <div className="hero-visual-over"><span>UN CLUB.</span><strong>MIL<br/>HISTORIAS.</strong><div className="visual-underline"/></div>
      <span className="visual-side-label">CLUB AMIGOS DEL BASKET / 001</span>
    </div>
  </div></div></section>
  <section className="home-raffles container" id="rifas"><div className="section-top"><div><div className="section-kicker"><span/> SUMATE A NUESTRAS CAMPAÑAS</div><h2>Rifas <em>activas.</em></h2><p>Elegí una causa, seleccioná tus números y colaborá.</p></div><div className="section-count">{String(raffles.length).padStart(2,"0")} <span>CAMPAÑAS</span></div></div>
    {raffles.length ? <div className="raffle-cards">{raffles.map(r=><RaffleCard key={r.id} raffle={r} sold={solds[r.id] || 0}/>)}</div> : <div className="empty-public"><Ticket size={38}/><h3>Pronto habrá nuevas rifas.</h3><p>Estamos preparando la próxima campaña solidaria del Club.</p></div>}
  </section>
  <section className="how-section" id="club"><div className="container how-grid"><div><div className="section-kicker"><span/> ASÍ DE SIMPLE</div><h2>Tres pasos.<br/><em>Mucho por lograr.</em></h2><p>Participar es fácil y transparente: elegís, transferís a la cuenta del Club y esperás la confirmación.</p></div><div className="steps-list"><div><span>01</span><div><strong>Elegí tus números</strong><p>Consultá cuáles están disponibles y reservá los que quieras.</p></div><Ticket size={22}/></div><div><span>02</span><div><strong>Transferí al CBU del Club</strong><p>La app te muestra los datos de la cuenta y el monto exacto.</p></div><Heart size={22}/></div><div><span>03</span><div><strong>Confirmamos tu participación</strong><p>Verificamos el ingreso en el banco y tus números quedan vendidos.</p></div><ShieldCheck size={22}/></div></div></div></section>
  <section className="closing-section"><div className="container closing-grid"><BallMark size={90}/><div><div className="eyebrow">EL CLUB LO HACEMOS ENTRE TODOS</div><h2>Cada número suma.<br/><em>Cada persona importa.</em></h2></div><Link href="/#rifas" className="circle-link" aria-label="Ver rifas"><ArrowUpRight size={28}/></Link></div></section>
  </main>;
}
