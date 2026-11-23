"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { ArrowRight, LockKeyhole } from "lucide-react";

const errText=(e:unknown)=>e instanceof Error?e.message:"No se pudo completar la operación.";

export function RequestPasswordResetForm() {
  const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false);
  const [sent,setSent]=useState(false);
  const [error,setError]=useState("");
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setError("");
    try {
      const {error}=await authClient.requestPasswordReset({
        email:email.trim(),
        redirectTo:window.location.origin+"/admin/restablecer"
      });
      if(error)throw new Error(error.message||"No se pudo solicitar el enlace.");
      setSent(true);
    } catch(e) {setError(errText(e));}
    finally {setBusy(false);}
  }
  if(sent)return <div className="login-form"><p>Si la cuenta está registrada, vas a recibir un enlace para establecer tu contraseña. Revisá también spam.</p><Link href="/admin/login">Volver al ingreso</Link></div>;
  return <form className="login-form" onSubmit={submit}>
    <label>Correo electrónico<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nombre@correo.com"/></label>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <button disabled={busy} className="primary-button wide">{busy?"Solicitando...":"Enviar enlace para crear contraseña"}<ArrowRight size={18}/></button>
    <p className="login-hint"><LockKeyhole size={14}/> El enlace se envía únicamente al correo registrado.</p>
  </form>;
}

export function ResetPasswordForm(){
  const [token,setToken]=useState<string|null>(null);
  const [expired,setExpired]=useState(false);
  const [password,setPassword]=useState("");
  const [confirmation,setConfirmation]=useState("");
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    const q=new URLSearchParams(window.location.search);
    setToken(q.get("token")||"");setExpired(!!q.get("error"));
  },[]);
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!token)return;
    if(password.length<12){setError("Elegí una contraseña de al menos 12 caracteres.");return;}
    if(password!==confirmation){setError("Las contraseñas no coinciden.");return;}
    setBusy(true);setError("");
    try{
      const {error}=await authClient.resetPassword({newPassword:password,token});
      if(error)throw new Error(error.message||"No se pudo establecer la contraseña.");
      window.history.replaceState({}, "", "/admin/restablecer");
      setToken("");setPassword("");setConfirmation("");setDone(true);
    }catch(e){setError(errText(e));}
    finally{setBusy(false);}
  }
  if(token===null)return <p>Comprobando enlace…</p>;
  if(done)return <div className="login-form"><p>Contraseña establecida. Ya podés ingresar al panel.</p><Link href="/admin/login" className="primary-button wide">Ir al panel <ArrowRight size={18}/></Link></div>;
  if(!token||expired)return <div className="login-form"><p>El enlace venció o no es válido.</p><Link href="/admin/recuperar">Solicitar otro enlace</Link></div>;
  return <form className="login-form" onSubmit={submit}>
    <label>Nueva contraseña<input required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>
    <label>Repetí la contraseña<input required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <button disabled={busy} className="primary-button wide">{busy?"Guardando...":"Establecer contraseña"}<ArrowRight size={18}/></button>
  </form>;
}
