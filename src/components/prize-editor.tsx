"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Save,Trophy,LockKeyhole} from "lucide-react";
import {PrizeFields,type PrizeDraft} from "@/components/prize-fields";
import type {Raffle,RafflePrize} from "@/lib/types";
export function PrizeEditor({raffle,initial,isDemo}:{raffle:Raffle;initial:Array<Pick<RafflePrize,"ordinal"|"title"|"description"|"image_url">>;isDemo:boolean}){
 const router=useRouter();
 const [prizes,setPrizes]=useState<PrizeDraft[]>(initial.length?initial.map(p=>({title:p.title,description:p.description,image_url:p.image_url??null})):
   [{title:raffle.prize||"",description:""}]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 const locked=raffle.status!=="draft"||!!raffle.prizes_locked||isDemo;
 async function save(){
  if(locked||busy)return;
  setBusy(true);setError("");setMessage("");
  try{
   const response=await fetch("/api/admin/rifas/"+raffle.id+"/premios",{method:"PUT",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({prizes})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"No se pudieron guardar los premios");
   setMessage("Lista guardada: "+prizes.length+" "+(prizes.length===1?"premio":"premios")+". El orden queda fijado al publicar.");
   router.refresh();
  }catch(e){setError(e instanceof Error?e.message:"Error al guardar");}
  finally{setBusy(false);}
 }
 return <section className="panel prize-editor" id="premios">
  <div className="prize-editor-heading">
   <div><span className="eyebrow gold-text">03 / PREMIOS</span><h2>Premios del bono</h2>
    <p>Cargá tantos premios como necesites (hasta 50) y ordenalos de primero a último antes de publicar. Cada número vendido solo puede ganar una vez.</p>
   </div><div className="prize-editor-total"><Trophy size={20}/><strong>{prizes.length}</strong><span>{prizes.length===1?"premio":"premios"}</span></div>
  </div>
  <PrizeFields prizes={prizes} onChange={value=>{setPrizes(value);setMessage("");}} max={raffle.ticket_count} disabled={locked} busy={busy} onBusy={setBusy} onError={setError}/>
  {!locked?<div className="prize-editor-footer">
    <button type="button" className="primary-button" disabled={busy||!prizes.length||prizes.some(p=>p.title.trim().length<2)}
     onClick={()=>void save()}>{busy?"Guardando...":"Guardar premios"} <Save size={16}/></button>
  </div>:<div className="draw-note"><LockKeyhole size={17}/> {isDemo?"La demo no permite guardar.":"La lista de premios ya está cerrada; el orden y sus características no pueden cambiarse."}</div>}
  {message&&<p role="status" className="prize-editor-success">{message}</p>}
  {error&&<p role="alert" className="form-error">{error}</p>}
  <p className="prize-editor-help">Los ganadores se seleccionarán todos juntos al iniciar la sesión, pero se revelarán y confirmarán premio por premio. El orden que guardás acá será el orden del sorteo.</p>
 </section>;
}
