import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Heart, ShieldCheck, Ticket, Trophy } from "lucide-react";
import { BallMark } from "@/components/brand";
import { RaffleCard } from "@/components/raffle-card";
import { getPublished } from "@/lib/data";
import { demoMode } from "@/lib/format";
import { demoTickets } from "@/lib/demo";
import { adminDb } from "@/lib/neon-db";
export const dynamic = "force-dynamic";
export default async function HomePage() {
  const raffles = await getPublished();
  const solds: Record<string,number> = {};
  if (demoMode()) raffles.forEach(r => solds[r.id] = demoTickets(r).filter(t=>t.status==="sold").length);
  else {
    const { data } = await adminDb().from("tickets").select("raffle_id").eq("status","sold");
    (data || []).forEach((t:{raffle_id:string})=>solds[t.raffle_id]=(solds[t.raffle_id] || 0) + 1);
  }
  return <main><section className="home-hero"><div className="container hero-inner"><div className="home-hero-text">
    <div className="hero-eyebrow"><span className="round-pulse"/> RIFAS OFICIALES DEL CLUB</div>
    <h1>La pasión nos<br/>une. <em>Tu ayuda<br/>nos impulsa.</em></h1>
    <p>Participá de nuestras rifas solidarias y ayudanos a seguir construyendo un club que crece con cada uno de nosotros.</p>
    <div className="hero-actions"><Link href="/#rifas" className="primary-button">Ver rifas disponibles <ArrowUpRight size={18}/></Link><span><ShieldCheck size={16}/> Aporte directo al Club</span></div>
    <div className="hero-bottom-line"><span>54°48′ S / 68°18′ O</span><span>USHUAIA · ARGENTINA</span></div>
  </div><div className="hero-visual"><div className="court-line court-one"/><div className="court-line court-two"/><div className="court-line court-three"/><div className="hero-ball"><div className="hero-ball-lines"/></div><div className="hero-visual-over"><span>UN CLUB.</span><strong>MIL<br/>HISTORIAS.</strong><div className="visual-underline"/></div><span className="visual-side-label">CLUB AMIGOS DEL BASKET / 001</span></div></div></section>
  <section className="home-raffles container" id="rifas"><div className="section-top"><div><div className="section-kicker"><span/> SUMATE A NUESTRAS CAMPAÑAS</div><h2>Rifas <em>activas.</em></h2><p>Elegí una causa, seleccioná tus números y colaborá.</p></div><div className="section-count">{String(raffles.length).padStart(2,"0")} <span>CAMPAÑAS</span></div></div>
    {raffles.length ? <div className="raffle-cards">{raffles.map(r=><RaffleCard key={r.id} raffle={r} sold={solds[r.id] || 0}/>)}</div> : <div className="empty-public"><Ticket size={38}/><h3>Pronto habrá nuevas rifas.</h3><p>Estamos preparando la próxima campaña solidaria del Club.</p></div>}
  </section>
  <section className="how-section" id="club"><div className="container how-grid"><div><div className="section-kicker"><span/> ASÍ DE SIMPLE</div><h2>Tres pasos.<br/><em>Mucho por lograr.</em></h2><p>Participar es fácil y transparente: elegís, transferís a la cuenta del Club y esperás la confirmación.</p></div><div className="steps-list"><div><span>01</span><div><strong>Elegí tus números</strong><p>Consultá cuáles están disponibles y reservá los que quieras.</p></div><Ticket size={22}/></div><div><span>02</span><div><strong>Transferí al CBU del Club</strong><p>La app te muestra los datos de la cuenta y el monto exacto.</p></div><Heart size={22}/></div><div><span>03</span><div><strong>Confirmamos tu participación</strong><p>Verificamos el ingreso en el banco y tus números quedan vendidos.</p></div><ShieldCheck size={22}/></div></div></div></section>
  <section className="closing-section"><div className="container closing-grid"><BallMark size={90}/><div><div className="eyebrow">EL CLUB LO HACEMOS ENTRE TODOS</div><h2>Cada número suma.<br/><em>Cada persona importa.</em></h2></div><Link href="/#rifas" className="circle-link" aria-label="Ver rifas"><ArrowUpRight size={28}/></Link></div></section>
  </main>;
}
