"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole } from "lucide-react";
export function LoginForm(){
  const router=useRouter();const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  async function login(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{
    const result=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});if(!result.ok){const data=await result.json().catch(()=>({}));throw new Error(data.error||"No se pudo iniciar sesión")};
    router.push("/admin");router.refresh();
  }catch(e){setError(e instanceof Error?e.message:"No se pudo iniciar sesión");}finally{setBusy(false);}}
  return <form onSubmit={login} className="login-form"><label>Correo electrónico<input type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@club.com"/></label><label>Contraseña<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••••"/></label>{error&&<p className="form-error">{error}</p>}<button disabled={busy} className="primary-button wide">{busy?"Ingresando...":"Ingresar al panel"}<ArrowRight size={18}/></button><p className="login-hint"><LockKeyhole size={14}/> Solo administradores autorizados del Club.</p></form>;
}
