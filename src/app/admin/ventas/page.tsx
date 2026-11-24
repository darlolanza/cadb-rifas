import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { SalesManager } from "@/components/sales-manager";
import { getAdminData } from "@/lib/data";
import { currentAdmin } from "@/lib/auth";
import { demoMode, money } from "@/lib/format";
export const dynamic="force-dynamic";
export default async function SalesPage(){
  if(!demoMode() && !(await currentAdmin()))redirect("/admin/login");
  const d=await getAdminData();
  const pending=d.reservations.filter(r=>r.status==="pending");
  return <AdminShell isDemo={demoMode()} title="Ventas y reservas" description="Revisá los pagos y administrá cada número reservado.">
    <div className="mini-stats"><div><span>RESERVAS PENDIENTES</span><strong>{pending.length}</strong></div><div><span>IMPORTE PENDIENTE DE VERIFICAR</span><strong>{money(pending.reduce((sum,reservation)=>sum+Number(reservation.amount_cents),0))}</strong></div><div><span>NÚMEROS CONFIRMADOS</span><strong>{d.reservations.filter(r=>r.status==="confirmed").reduce((total,r)=>total+r.numbers.length,0)}</strong></div></div>
    <SalesManager reservations={d.reservations} raffles={d.raffles} isDemo={demoMode()}/>
  </AdminShell>;
}
