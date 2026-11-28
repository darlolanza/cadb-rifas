import { notFound,redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { RaffleForm } from "@/components/raffle-form";
import { PrizeEditor } from "@/components/prize-editor";
import { ArchiveRaffle } from "@/components/archive-raffle";
import { DeleteRaffle } from "@/components/delete-raffle";
import { currentAdmin } from "@/lib/auth";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { demoRaffles } from "@/lib/demo";
import type { Raffle,RafflePrize } from "@/lib/types";
export const dynamic="force-dynamic";
export default async function EditRaffle({params}:{params:Promise<{id:string}>}){
  if(!demoMode() && !(await currentAdmin()))redirect("/admin/login");
  const {id}=await params;const raffle=demoMode()?demoRaffles.find(r=>r.id===id):(await adminDb().from("raffles").select("*").eq("id",id).maybeSingle()).data as Raffle|null;
  if(!raffle)notFound();
  const prizes=demoMode()?[]:(await adminDb().from("raffle_prizes").select("ordinal,title,description,image_url").eq("raffle_id",id)
    .order("ordinal",{ascending:true})).data as Array<Pick<RafflePrize,"ordinal"|"title"|"description"|"image_url">>;
  const session=demoMode()?null:(await adminDb().from("raffle_live_draws").select("status").eq("raffle_id",id).maybeSingle()).data;
  const canArchive=raffle.mode!=="sale"&&raffle.status==="closed"&&session?.status==="confirmed";
  return <AdminShell isDemo={demoMode()} title="Editar bono" description={raffle.mode==="sale"?"Editá el producto, su disponibilidad y las instrucciones de retiro.":"Modificá el bono y ordená sus premios antes de publicarlo."}>
    {!raffle.archived_at&&<RaffleForm raffle={raffle} isDemo={demoMode()}/>}
    {!raffle.archived_at&&raffle.mode!=="sale"&&<PrizeEditor raffle={raffle} initial={prizes||[]} isDemo={demoMode()}/>}
    {!raffle.is_test&&(canArchive||raffle.archived_at)&&<ArchiveRaffle id={raffle.id} title={raffle.title} archived={!!raffle.archived_at} isDemo={demoMode()}/>}
    {(raffle.is_test||(!session&&!raffle.archived_at))&&<DeleteRaffle raffleId={raffle.id} raffleTitle={raffle.title} isTest={!!raffle.is_test} isDemo={demoMode()}/>}
  </AdminShell>;
}
