import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { RaffleExperience } from "@/components/raffle-experience";
import { getRaffle } from "@/lib/data";
import { demoMode } from "@/lib/format";
export const dynamic = "force-dynamic";
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
  const {slug}=await params;const data=await getRaffle(slug);
  return {title:data?.raffle.title || "Bono",description:data?.raffle.summary || "Bonos del Club"};
}
export default async function RafflePage({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;const data=await getRaffle(slug);if(!data)notFound();
  return <RaffleExperience initial={data} isDemo={demoMode()}/>;
}
