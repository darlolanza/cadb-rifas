import { notFound,redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { RaffleForm } from "@/components/raffle-form";
import { currentAdmin } from "@/lib/auth";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { demoRaffles } from "@/lib/demo";
import type { Raffle } from "@/lib/types";
export const dynamic="force-dynamic";
export default async function EditRaffle({params}:{params:Promise<{id:string}>}){
  if(!demoMode() && !(await currentAdmin()))redirect("/admin/login");
  const {id}=await params;const raffle=demoMode()?demoRaffles.find(r=>r.id===id):(await adminDb().from("raffles").select("*").eq("id",id).maybeSingle()).data as Raffle|null;
  if(!raffle)notFound();
  return <AdminShell isDemo={demoMode()} title="Editar rifa" description="Modificá su contenido y consultá la configuración."><RaffleForm raffle={raffle} isDemo={demoMode()}/></AdminShell>;
}
