"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, AlertTriangle } from "lucide-react";

export function DeleteRaffle({raffleId, raffleTitle, isDemo,isTest=false}:{raffleId:string;raffleTitle:string;isDemo:boolean;isTest?:boolean}) {
  const router=useRouter();
  const [open,setOpen]=useState(false);
  const [confirmation,setConfirmation]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [warning,setWarning]=useState("");
  async function deleteRaffle(){
    if(confirmation!==raffleTitle || busy || isDemo)return;
    setBusy(true);setError("");setWarning("");
    try {
      const response=await fetch(`/api/admin/rifas/${raffleId}`,{
        method:"DELETE",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({confirmation})
      });
      const data=await response.json();
      if(!response.ok)throw new Error(data.error || "No se pudo eliminar el bono");
      if(data.storage_warning){
        setWarning("Se eliminó el bono de la base de datos, pero algunos archivos adjuntos no pudieron borrarse del almacenamiento. Revisá los registros de Cloudflare.");
        setOpen(false);
        return;
      }
      router.replace("/admin/rifas");
      router.refresh();
    }catch(e){setError(e instanceof Error?e.message:"No se pudo eliminar el bono");}
    finally{setBusy(false);}
  }
  return <section className="panel form-panel" style={{marginTop:24,borderColor:"#efc4c0"}}>
    <div className="panel-title"><div><span className="eyebrow muted">ZONA DE PELIGRO</span><h2>Eliminar bono</h2></div><Trash2 size={20} color="#b42318"/></div>
    <p style={{margin:"12px 0 18px",color:"#706c67",lineHeight:1.6}}>
      Elimina definitivamente este bono, sus números, compradores, reservas, pagos registrados, premios y datos de sorteo que todavía no se hayan ejecutado. También intenta borrar sus comprobantes y portada almacenados.
      {isTest?"Esta campaña de prueba se puede eliminar incluso después del sorteo.":"No afecta otros bonos. Si el sorteo ya se inició o tiene un resultado verificado, no se permite borrar sus registros."}
    </p>
    {!open?<button type="button" className="outline-button" disabled={isDemo} onClick={()=>{setOpen(true);setError("");setConfirmation("");}} style={{borderColor:"#cf655b",color:"#ae2d23"}}>
      <Trash2 size={16}/> Eliminar este bono
    </button>:<div style={{border:"1px solid #efc4c0",padding:18,borderRadius:8}}>
      <p style={{display:"flex",gap:8,alignItems:"center",color:"#ae2d23",fontWeight:700}}><AlertTriangle size={19}/> Esta acción no se puede deshacer.</p>
      <p style={{margin:"12px 0"}}>Para confirmar, escribí exactamente el nombre del bono: <strong>{raffleTitle}</strong></p>
      <input aria-label="Confirmar nombre del bono" value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="off" spellCheck={false} style={{width:"100%",padding:12,border:"1px solid #cfc9c4",borderRadius:6}}/>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}>
        <button type="button" disabled={busy} className="outline-button" onClick={()=>{setOpen(false);setError("");setConfirmation("");}}>Cancelar</button>
        <button type="button" disabled={busy||confirmation!==raffleTitle} onClick={deleteRaffle}
          style={{padding:"10px 16px",background:"#b42318",color:"#fff",border:0,borderRadius:6,cursor:busy?"wait":"pointer",opacity:(busy||confirmation!==raffleTitle)?0.5:1}}>
          {busy?"Eliminando...":"Eliminar definitivamente"}
        </button>
      </div>
    </div>}
    {error&&<p role="alert" className="alert error" style={{marginTop:12}}>{error}</p>}
    {warning&&<p role="alert" className="alert error" style={{marginTop:12}}>{warning}</p>}
  </section>;
}
