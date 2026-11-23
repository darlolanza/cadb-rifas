import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BallMark } from "@/components/brand";
import { RequestPasswordResetForm } from "@/components/password-reset-forms";
export const dynamic="force-dynamic";
export default function RecoverPage(){
  return <main className="login-page">
    <div className="login-visual"><BallMark size={90}/><h1>Un club.<br/><em>Un equipo.</em></h1><p>Panel de rifas · Club de Amigos del Basket</p><div className="login-graphic"/></div>
    <div className="login-area">
      <Link href="/admin/login" className="back-link"><ArrowLeft size={16}/> Volver al ingreso</Link>
      <div className="login-inner">
        <div className="eyebrow gold-text">ACCESO PRIVADO</div>
        <h2>Crear o recuperar contraseña.</h2>
        <p>Escribí el correo del administrador y recibirás un enlace seguro para establecer tu contraseña.</p>
        <RequestPasswordResetForm/>
      </div>
    </div>
  </main>;
}
