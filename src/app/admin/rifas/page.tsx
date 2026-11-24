import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { RafflesManager } from "@/components/raffles-manager";
import { getAdminData } from "@/lib/data";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";
export const dynamic="force-dynamic";
export default async function RafflesPage(){
  if(!demoMode() && !(await currentAdmin()))redirect("/admin/login");
  const data=await getAdminData();
  return <AdminShell isDemo={demoMode()} title="Mis bonos" description="Creá, publicá y controlá todas las campañas del Club."><RafflesManager {...data} isDemo={demoMode()}/></AdminShell>;
}
