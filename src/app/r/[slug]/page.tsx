import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicDrawSection } from "@/components/public-draw";
import { dateAR } from "@/lib/format";
import { RaffleExperience } from "@/components/raffle-experience";
import { getRaffle } from "@/lib/data";
import { demoMode } from "@/lib/format";
export const dynamic = "force-dynamic";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
  const {slug}=await params;const data=await getRaffle(slug);
  return {title:data?.raffle.title || "Bono",description:data?.raffle.summary || "Bonos del Club"};
}
export default async function RafflePage({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;const data=await getRaffle(slug);if(!data)notFound();
  if(data.raffle.archived_at)return <main className="container public-surface" style={{paddingTop:32}}><Link href="/#rifas" className="outline-button">← Ver bonos y ventas</Link><div className="public-title-row"><div><div className="eyebrow gold-text">HISTORIAL · SORTEO ARCHIVADO</div><h1>{data.raffle.title}</h1><p>Fecha del sorteo: {dateAR(data.raffle.draw_at)}</p></div></div><PublicDrawSection raffle={data.raffle} prizes={data.prizes}/></main>;
  return <>{data.raffle.is_test&&<div role="alert" style={{padding:16,textAlign:"center",background:"#fff0be",color:"#332600",fontWeight:700}}>CAMPAÑA DE PRUEBA · No realices transferencias ni utilices datos personales reales.</div>}<RaffleExperience initial={data} isDemo={demoMode()}/></>;
}
