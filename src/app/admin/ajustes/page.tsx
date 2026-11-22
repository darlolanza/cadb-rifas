import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { SettingsForm } from "@/components/settings-form";
import { getAdminData } from "@/lib/data";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";
export const dynamic="force-dynamic";
export default async function SettingsPage(){
  if(!demoMode() && !(await currentAdmin()))redirect("/admin/login");
  const {settings}=await getAdminData();
  return <AdminShell isDemo={demoMode()} title="Configuración" description="Administrá los datos bancarios y las preferencias del Club."><SettingsForm initial={settings} isDemo={demoMode()}/></AdminShell>;
}
