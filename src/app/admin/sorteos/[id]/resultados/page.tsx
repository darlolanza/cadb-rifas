import {notFound,redirect} from "next/navigation";
import Link from "next/link";
import {LockKeyhole,Monitor,ArrowLeft} from "lucide-react";
import {currentAdmin} from "@/lib/auth";
import {adminDb} from "@/lib/neon-db";
import {finalResults} from "@/lib/final-results";
import {padded} from "@/lib/format";
import {WinnerNumbers} from "@/components/winner-numbers";
import {WinnerContact} from "@/components/winner-contact";
export const dynamic="force-dynamic";
export default async function FinalPage({params}:{params:Promise<{id:string}>}){
  if(!(await currentAdmin()))redirect("/admin/login");
  const {id}=await params;
  if(!/^[a-f0-9-]{36}$/i.test(id))notFound();
  const result=await finalResults(id,"id");
  if(!result)notFound();
  const db=adminDb();
  const contacts=await Promise.all(result.winners.map(async w=>{
    const ticket=await db.from("tickets").select("reservation_id").eq("raffle_id",id).eq("number",w.winner_number).eq("status","sold").maybeSingle();
    if(ticket.error)throw ticket.error;
    if(!ticket.data?.reservation_id)return null;
    const res=await db.from("reservations").select("id,buyer_name,buyer_phone").eq("id",ticket.data.reservation_id).eq("raffle_id",id).eq("status","confirmed").maybeSingle();
    if(res.error)throw res.error;
    return res.data as {id:string;buyer_name:string;buyer_phone:string}|null;
  }));
  return <main className="winner-admin">
    <nav className="winner-nav"><Link href="/admin/sorteos" className="outline-button"><ArrowLeft size={17}/> Volver a sorteos</Link>
      {!result.is_test&&<a className="primary-button" href={"/r/"+result.slug+"/resultados"} target="_blank" rel="noopener noreferrer"><Monitor size={18}/> Modo presentación</a>}</nav>
    <WinnerNumbers result={result}/>
    <section className="winner-private" aria-labelledby="private-heading">
      <h2 id="private-heading"><LockKeyhole size={20}/> Reservas ganadoras · Solo administradores</h2>
      <p>Recuperá o generá un enlace privado para compartir con cada ganador. Los enlaces originales siguen siendo válidos. WhatsApp abre un borrador; no envía mensajes automáticamente.</p>
      {result.winners.map((w,i)=><article className="winner-contact-row" key={w.ordinal}>
        <div><strong>{w.ordinal}º premio · {padded(w.winner_number,result.ticket_count)}</strong><p>{w.title}</p></div>
        {contacts[i]?<WinnerContact contact={contacts[i]!} number={padded(w.winner_number,result.ticket_count)} raffle={result.title}/>:<p>No se encontró la reserva acreditada. Revisá las ventas.</p>}
      </article>)}
    </section>
  </main>;
}
