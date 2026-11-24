import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { AdminDashboard } from "@/components/admin-dashboard";
import { getAdminData } from "@/lib/data";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";
export const dynamic="force-dynamic";
export default async function DashboardPage(){
  if(!demoMode() && !(await currentAdmin()))redirect("/admin/login");
  const data=await getAdminData();
  return <AdminShell isDemo={demoMode()} title="Resumen general" description="Todo lo que pasa con tus bonos, en un solo lugar."><AdminDashboard {...data}/></AdminShell>;
}
