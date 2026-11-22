import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { RaffleForm } from "@/components/raffle-form";
import { currentAdmin } from "@/lib/supabase";
import { demoMode } from "@/lib/format";
export const dynamic="force-dynamic";
export default async function NewRaffle(){if(!demoMode() && !(await currentAdmin()))redirect("/admin/login");return <AdminShell title="Nueva rifa" description="Prepará una campaña del Club, de principio a fin."><RaffleForm isDemo={demoMode()}/></AdminShell>;}
