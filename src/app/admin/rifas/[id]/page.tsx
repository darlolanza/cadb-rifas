import { notFound,redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { RaffleForm } from "@/components/raffle-form";
import { PrizeEditor } from "@/components/prize-editor";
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
  const prizes=demoMode()?[]:(await adminDb().from("raffle_prizes").select("ordinal,title,description").eq("raffle_id",id)
    .order("ordinal",{ascending:true})).data as Array<Pick<RafflePrize,"ordinal"|"title"|"description">>;
  return <AdminShell isDemo={demoMode()} title="Editar bono" description="Modificá el bono y ordená todos sus premios antes de publicarla.">
    <RaffleForm raffle={raffle} isDemo={demoMode()}/>
    <PrizeEditor raffle={raffle} initial={prizes||[]} isDemo={demoMode()}/>
    <DeleteRaffle raffleId={raffle.id} raffleTitle={raffle.title} isDemo={demoMode()}/>
  </AdminShell>;
}
