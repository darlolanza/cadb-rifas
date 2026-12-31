import {notFound} from "next/navigation";
import Link from "next/link";
import {finalResults} from "@/lib/final-results";
import {WinnerNumbers} from "@/components/winner-numbers";
export const dynamic="force-dynamic";
export const metadata={title:"Números ganadores"};
export default async function Presentation({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params;
  const result=await finalResults(slug,"slug");
  if(!result)notFound();
  return <main className="winner-presentation"><WinnerNumbers result={result}/><Link href={"/r/"+slug} className="outline-button">Volver al bono</Link></main>;
}
