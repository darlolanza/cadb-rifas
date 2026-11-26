"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Archive} from "lucide-react";
export function ArchiveRaffle({id,title,archived,isDemo}:{id:string;title:string;archived:boolean;isDemo:boolean}){
 const router=useRouter();const [name,setName]=useState("");const [delivered,setDelivered]=useState(false);const [open,setOpen]=useState(false);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 async function archive(){
  if(busy||isDemo||name!==title||!delivered)return;
  setBusy(true);setMessage("");
  try{const res=await fetch(`/api/admin/rifas/${id}/archivar`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({confirmation:name,delivered})});const data=await res.json();if(!res.ok)throw Error(data.error||"No se pudo archivar");
   setMessage(data.storage_warning?"Sorteo archivado. No se pudo limpiar la portada; podés reintentar.":"Sorteo archivado correctamente.");setOpen(false);router.refresh();
  }catch(e){setMessage(e instanceof Error?e.message:"Error al archivar");}finally{setBusy(false);}
 }
 return <section className="panel form-panel" style={{marginTop:24}}>
  <div className="panel-title"><h2>{archived?"Sorteo archivado":"Archivar sorteo"}</h2><Archive size={22}/></div>
  <p>Conserva el resultado, la evidencia del sorteo y los registros contables. Retira la portada y la selección de números de la página pública.</p>
  {!open?<button type="button" className="outline-button" disabled={isDemo} onClick={()=>setOpen(true)}>{archived?"Reintentar limpieza de portada":"Archivar sorteo"}</button>:<>
   <label style={{display:"flex",alignItems:"center",gap:10}}><input type="checkbox" checked={delivered} onChange={e=>setDelivered(e.target.checked)} style={{width:18,minHeight:18}}/> Confirmo que todos los premios fueron entregados y no quedan reclamos pendientes.</label>
   <label>Escribí el nombre exacto: {title}<input value={name} onChange={e=>setName(e.target.value)} autoComplete="off"/></label>
   <div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button type="button" className="outline-button" disabled={busy} onClick={()=>setOpen(false)}>Cancelar</button><button type="button" className="primary-button" disabled={busy||!delivered||name!==title} onClick={archive}>{busy?"Archivando…":"Confirmar archivado"}</button></div>
  </>}
  {message&&<p role="status" style={{marginTop:12}}>{message}</p>}
 </section>;
}
