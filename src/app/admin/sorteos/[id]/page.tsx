import { notFound,redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { DrawManager } from "@/components/draw-manager";
import { currentAdmin } from "@/lib/auth";
import { adminDb } from "@/lib/neon-db";
import { demoMode } from "@/lib/format";
import { demoRaffles } from "@/lib/demo";
import type { Raffle, RaffleDraw } from "@/lib/types";
export const dynamic="force-dynamic";
export default async function EditDraw({params}:{params:Promise<{id:string}>}){
  const isDemo=demoMode();
  if(!isDemo && !(await currentAdmin()))redirect("/admin/login");
  const {id}=await params;
  const {data:raffle,error:raffleError}=isDemo
    ? {data:demoRaffles.find(x=>x.id===id)||null,error:null}
    : await adminDb().from("raffles").select("*").eq("id",id).maybeSingle();
  if(raffleError||!raffle)notFound();
  const draw=isDemo?null:(await adminDb().from("raffle_draws").select("*").eq("raffle_id",id).maybeSingle()).data as RaffleDraw|null;
  return <AdminShell isDemo={isDemo} title="Sorteo y resultados" description={raffle.title}>
    <DrawManager raffle={raffle as Raffle} draw={draw} isDemo={isDemo}/>
  </AdminShell>;
}
