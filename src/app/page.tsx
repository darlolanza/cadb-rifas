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
    const [soldGroups, {data: prizeRows, error: prizesError}] = await Promise.all([
      Promise.all(raffles.filter(r=>!r.archived_at).map(r=>adminDb().from("tickets").select("raffle_id").eq("raffle_id",r.id).eq("status","sold"))),
      adminDb().from("raffle_prizes")
        .select("id,raffle_id,ordinal,title,winner_number,confirmed_at")
        .eq("status","confirmed")
        .order("confirmed_at",{ascending:false})
        .range(0,2)
    ]);
    soldGroups.flatMap(group=>group.data||[]).forEach((t:{raffle_id:string})=>solds[t.raffle_id]=(solds[t.raffle_id] || 0) + 1);
    if (prizesError) {
      console.error("No se pudieron cargar los resultados recientes:", prizesError.message);
    } else {
      const byId = new Map(raffles.map(r => [r.id,r]));
      recentResults = (prizeRows || []).flatMap((prize:{
        id:string;raffle_id:string;ordinal:number;title:string;
        winner_number:number|null;confirmed_at:string|null;
      }) => {
        const raffle = byId.get(prize.raffle_id);
        if (!raffle || raffle.is_test || prize.winner_number===null || !prize.confirmed_at) return [];
        return [{
          id:prize.id,raffleSlug:raffle.slug,raffleTitle:raffle.title,
          drawDate:raffle.draw_at,confirmedAt:prize.confirmed_at,
          prizeOrdinal:prize.ordinal,prizeTitle:prize.title,
          winningNumber:prize.winner_number,digits:String(raffle.ticket_count).length
        }];
      });
    }
  }
  const active = raffles.filter(r=>r.status==="published");
  const closed = raffles.filter(r=>r.status==="closed");
  return <main className="campaign-home"><section className="home-hero compact-hero"><div className="container hero-inner"><div className="home-hero-text">
    <div className="hero-eyebrow"><span className="round-pulse"/> COLABORÁ CON EL CLUB</div>
    <h1>La pasión nos une. <em>Tu ayuda nos impulsa.</em></h1>
    <p>Participá de nuestros bonos y ventas solidarias. Ayudanos a seguir creciendo.</p>
    <div className="hero-actions"><Link href="/#rifas" className="primary-button">Ver bonos y ventas <ArrowUpRight size={18}/></Link><span><ShieldCheck size={16}/> Aporte directo al Club</span></div>
    <div className="hero-bottom-line"><span>54°48′ S / 68°18′ O</span><span>USHUAIA · ARGENTINA</span></div>
  </div><div className="hero-visual">
    <div className="hero-visual-art" aria-hidden="true">
      <div className="court-line court-one"/><div className="court-line court-two"/><div className="court-line court-three"/>
      <img className="hero-bee" src="/cadb-bee-hero.png" alt="" />
      <div className="hero-visual-over"><span>UN CLUB.</span><strong>MIL<br/>HISTORIAS.</strong><div className="visual-underline"/></div>
      <span className="visual-side-label">CLUB AMIGOS DEL BASKET / 001</span>
    </div>
  </div></div></section>
  <section className="home-raffles container" id="rifas"><div className="section-top"><div><div className="section-kicker"><span/> ABIERTO A TODA LA COMUNIDAD</div><h2>Bonos y ventas <em>solidarias.</em></h2><p>Participá de nuestros sorteos o comprá nuestros productos. No necesitás ser socio del Club.</p></div><div className="section-count">{String(active.length).padStart(2,"0")} <span>VIGENTES</span></div></div>
    {active.length ? <div className="raffle-cards">{active.map(r=><RaffleCard key={r.id} raffle={r} sold={solds[r.id] || 0}/>)}</div> : <div className="empty-public"><Ticket size={38}/><h3>Pronto habrá nuevos bonos y ventas.</h3><p>Estamos preparando nuevas propuestas para colaborar con el Club.</p></div>}
  </section>
  <section className="home-results container">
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
  </section>
  {closed.length>0 && <section className="home-archive container"><div className="section-top"><div><div className="section-kicker"><span/> HISTORIAL DEL CLUB</div><h2>Bonos y ventas <em>anteriores.</em></h2><p>Consultá las iniciativas que ya finalizaron.</p></div></div><div className="raffle-cards">{closed.map(r=>r.archived_at?<Link key={r.id} href={`/r/${r.slug}#sorteo`} className="hero-result-card" style={{padding:18,background:"#f7f6f2"}}><div className="hero-result-info"><span className="eyebrow gold-text"><Trophy size={14}/> SORTEO ARCHIVADO</span><strong className="hero-result-title">{r.title}</strong><small className="hero-result-raffle">{resultDate(r.draw_at)} · Ver resultados</small></div><ArrowUpRight size={18}/></Link>:<RaffleCard key={r.id} raffle={r} sold={solds[r.id] || 0}/>)}</div></section>}
  <section className="how-section" id="club"><div className="container how-grid"><div><div className="section-kicker"><span/> ASÍ DE SIMPLE</div><h2>Tres pasos.<br/><em>Mucho por lograr.</em></h2><p>Participar es fácil y transparente: elegís, transferís a la cuenta del Club y esperás la confirmación.</p></div><div className="steps-list"><div><span>01</span><div><strong>Elegí tus números</strong><p>Consultá cuáles están disponibles y reservá los que quieras.</p></div><Ticket size={22}/></div><div><span>02</span><div><strong>Transferí al CBU del Club</strong><p>La app te muestra los datos de la cuenta y el monto exacto.</p></div><Heart size={22}/></div><div><span>03</span><div><strong>Confirmamos tu participación</strong><p>Verificamos el ingreso en el banco y tus números quedan vendidos.</p></div><ShieldCheck size={22}/></div></div></div></section>
  <section className="closing-section"><div className="container closing-grid"><BallMark size={90}/><div><div className="eyebrow">EL CLUB LO HACEMOS ENTRE TODOS</div><h2>Cada número suma.<br/><em>Cada persona importa.</em></h2></div><Link href="/#rifas" className="circle-link" aria-label="Ver bonos y ventas"><ArrowUpRight size={28}/></Link></div></section>
  <style>{`
.campaign-home .compact-hero .hero-inner{min-height:0;grid-template-columns:62% 38%}
.campaign-home .compact-hero .home-hero-text{padding:30px 28px 27px 0;justify-content:center}
.campaign-home .compact-hero h1{font-size:clamp(32px,3.7vw,57px);line-height:1.07;margin:13px 0 10px;max-width:760px}
.campaign-home .compact-hero .home-hero-text>p{font-size:14px;line-height:1.5;margin:0 0 16px;max-width:600px}
.campaign-home .compact-hero .hero-bottom-line{display:none}
.campaign-home .compact-hero .hero-visual{display:block;min-height:0;height:auto}
.campaign-home .compact-hero .hero-visual-art{height:100%;min-height:230px}
.campaign-home .compact-hero .hero-visual-over{left:22px;bottom:20px}
.campaign-home .compact-hero .hero-visual-over>strong{font-size:clamp(28px,3vw,44px)}
.campaign-home .compact-hero .hero-bee{right:-9%;width:75%;height:130%;top:-15%}
.campaign-home .home-raffles{padding-top:30px;padding-bottom:36px;scroll-margin-top:16px}
.campaign-home .section-top h2{font-size:clamp(30px,3.5vw,44px);margin:10px 0 5px}
.campaign-home .section-top p{margin-bottom:0}
.campaign-home .section-count{font-size:40px}
.campaign-home .raffle-cards{margin-top:19px}
.campaign-home .raffle-card-art{height:clamp(140px,15vw,205px)}
.campaign-home .raffle-card-body{padding:18px}
.campaign-home .raffle-card h3{margin:10px 0 6px}
.campaign-home .progress-meta{margin-top:14px}
.campaign-home .raffle-bottom{padding-top:15px;gap:8px}
.campaign-home #rifas .view-cta{background:var(--gold);color:var(--black);border-radius:5px;padding:12px 15px;min-height:44px}
.campaign-home #rifas .raffle-card:hover .view-cta{background:var(--gold-bright)}
.campaign-home .raffle-card:focus-visible{outline:3px solid #a77c10;outline-offset:3px}
.campaign-home .home-results{padding-bottom:36px}
.campaign-home .home-results .hero-results-panel{border:1px solid #e3dfd5;background:#f7f6f2;border-radius:8px;padding:23px}
.campaign-home .home-results .hero-results-scroll{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));overflow:visible;padding:0}
.campaign-home .home-results .hero-result-card{background:#fff}
.campaign-home .home-results .hero-results-period{color:#a77c10}
.campaign-home .home-archive{padding-bottom:45px}
@media(max-width:700px){
.campaign-home .compact-hero .hero-inner{display:grid;grid-template-columns:minmax(0,1fr) 96px;gap:8px}
.campaign-home .compact-hero .home-hero-text{padding:18px 0}
.campaign-home .compact-hero h1{font-size:clamp(26px,7vw,39px);margin:9px 0}
.campaign-home .compact-hero .hero-eyebrow{font-size:8px;letter-spacing:.07em}
.campaign-home .compact-hero .home-hero-text>p{font-size:12px;margin-bottom:10px}
.campaign-home .compact-hero .hero-actions{gap:0}
.campaign-home .compact-hero .hero-actions>span{display:none}
.campaign-home .compact-hero .hero-actions .primary-button{min-height:40px;font-size:11px;padding:9px 10px;gap:8px}
.campaign-home .compact-hero .hero-visual-art{min-height:0;background:transparent}
.campaign-home .compact-hero .hero-visual{background:transparent}
.campaign-home .compact-hero .hero-bee{width:155%;height:100%;top:0;right:-35%}
.campaign-home .compact-hero .hero-visual-over,.campaign-home .compact-hero .visual-side-label,.campaign-home .compact-hero .court-line,.campaign-home .compact-hero .hero-visual-art:before{display:none}
.campaign-home .home-raffles{padding-top:22px;padding-bottom:25px}
.campaign-home .section-count{font-size:30px}
.campaign-home .raffle-cards{margin-top:14px}
.campaign-home .raffle-card-art{height:150px}
.campaign-home .home-results .hero-results-panel{padding:17px}
}
`}</style></main>;
}
