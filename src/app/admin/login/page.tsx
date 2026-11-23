import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { BallMark } from "@/components/brand";
import { currentAdmin } from "@/lib/auth";
import { demoMode } from "@/lib/format";
export const dynamic="force-dynamic";
export default async function LoginPage(){if(!demoMode() && await currentAdmin())redirect("/admin");
  return <main className="login-page"><div className="login-visual"><BallMark size={90}/><h1>Gestioná cada<br/>número. <em>Impulsá<br/>al equipo.</em></h1><p>Panel de rifas · Club de Amigos del Basket</p><div className="login-graphic"/></div>
    <div className="login-area"><Link href="/" className="back-link"><ArrowLeft size={16}/> Volver al sitio</Link><div className="login-inner"><div className="eyebrow gold-text">ACCESO PRIVADO</div><h2>Bienvenido<br/>al panel.</h2><p>Ingresá con tus credenciales para controlar las rifas, ventas y comprobantes.</p>{demoMode()?<><div className="alert warning">Estás en modo demostración, sin base PostgreSQL local configurada. Podés explorar el panel con datos ficticios.</div><Link href="/admin" className="primary-button wide">Explorar demo <ShieldCheck size={18}/></Link></>:<LoginForm/>}</div></div></main>;
}
