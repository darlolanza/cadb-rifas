import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BallMark } from "@/components/brand";
import { ResetPasswordForm } from "@/components/password-reset-forms";
export const dynamic="force-dynamic";
export default function ResetPage(){
  return <main className="login-page">
    <div className="login-visual"><BallMark size={90}/><h1>Tu club.<br/><em>Tu acceso.</em></h1><p>Panel de bonos · Club de Amigos del Basket</p><div className="login-graphic"/></div>
    <div className="login-area">
      <Link href="/admin/login" className="back-link"><ArrowLeft size={16}/> Volver al ingreso</Link>
      <div className="login-inner">
        <div className="eyebrow gold-text">ACCESO PRIVADO</div>
        <h2>Establecer contraseña.</h2>
        <p>Ingresá una contraseña segura para tu cuenta de administración.</p>
        <ResetPasswordForm/>
      </div>
    </div>
  </main>;
}
