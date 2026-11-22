"use client";
import { useState } from "react";
import { Save, ShieldCheck, Info } from "lucide-react";
import type { Bank } from "@/lib/types";
export function SettingsForm({initial,isDemo}:{initial:Bank|null;isDemo:boolean}){
  const [holder,setHolder]=useState(initial?.holder || "");const [bank,setBank]=useState(initial?.bank_name || "");
  const [cbu,setCbu]=useState(initial?.cbu || "");const [alias,setAlias]=useState(initial?.alias || "");
  const [whatsapp,setWhatsapp]=useState(initial?.whatsapp || "");const [instructions,setInstructions]=useState(initial?.instructions || "");
  const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [saved,setSaved]=useState(false);
  async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");setSaved(false);
    try{const response=await fetch("/api/admin/ajustes",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({holder,bank_name:bank,cbu,alias,whatsapp,instructions})});const result=await response.json();if(!response.ok)throw new Error(result.error);setSaved(true);}catch(e){setError(e instanceof Error?e.message:"Error");}finally{setBusy(false);}}
  return <div className="settings-grid"><form onSubmit={save} className="panel form-panel"><div className="panel-title"><div><span className="eyebrow muted">DATOS DE TRANSFERENCIA</span><h2>Cuenta bancaria del Club</h2></div></div><p>Estos datos aparecerán únicamente al participante que complete una reserva, para que pueda transferir el monto exacto.</p>
    <div className="form-grid-two"><label className="span-full">Titular de la cuenta<input required value={holder} onChange={e=>setHolder(e.target.value)} placeholder="Nombre legal de la cuenta"/></label>
      <label>Banco<input required value={bank} onChange={e=>setBank(e.target.value)} placeholder="Ej.: Banco de Tierra del Fuego"/></label>
      <label>Alias de la cuenta<input required minLength={6} value={alias} onChange={e=>setAlias(e.target.value)} placeholder="CLUB.BASKET..."/></label>
      <label className="span-full">CBU · 22 dígitos<input required inputMode="numeric" pattern="[0-9]{22}" maxLength={22} minLength={22} value={cbu} onChange={e=>setCbu(e.target.value.replace(/\D/g, ""))} placeholder="0000000000000000000000"/></label>
      <label className="span-full">WhatsApp de contacto<input value={whatsapp} onChange={e=>setWhatsapp(e.target.value)} placeholder="+54 9 ..."/></label>
      <label className="span-full">Indicaciones para transferir<textarea rows={4} maxLength={1200} value={instructions} onChange={e=>setInstructions(e.target.value)} placeholder="Usá el importe exacto y adjuntá el comprobante..."/></label>
    </div>{error&&<div className="alert error">{error}</div>}{saved&&<div className="alert success">Datos guardados correctamente.</div>}
    <button type="submit" className="primary-button" disabled={isDemo||busy}>{busy?"Guardando...":"Guardar cuenta"}<Save size={17}/></button>{isDemo&&<p className="hint">No se pueden guardar datos bancarios durante la demostración.</p>}
  </form><aside><div className="panel form-panel note-card"><ShieldCheck size={24}/><h3>Control de pagos</h3><p>El sistema no se conecta al home banking. Las transferencias deberán verificarse en la cuenta bancaria del Club antes de marcar una venta como confirmada.</p><p>Los números reservados seguirán apartados hasta que decidas confirmar o rechazar.</p></div>
    <div className="panel form-panel"><div className="eyebrow muted">SEGURIDAD</div><h3>Administración privada</h3><p>Las credenciales de Supabase quedan del lado del servidor. Los comprobantes se almacenan en un bucket privado y se abren con enlaces temporales.</p></div></aside></div>;
}
