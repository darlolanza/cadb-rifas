import type { Metadata } from "next";
import { ReservationExperience } from "@/components/reservation-experience";
export const metadata:Metadata = {title:"Consultar mi reserva",robots:{index:false,follow:false}};
export default async function ReservationPage({params,searchParams}:{params:Promise<{id:string}>,searchParams:Promise<{clave?:string}>}){
  const {id}=await params;const {clave}=await searchParams;
  return <ReservationExperience id={id} token={clave || ""}/>;
}
