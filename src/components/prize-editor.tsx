"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowDown,ArrowUp,Plus,Save,Trash2,Trophy,LockKeyhole} from "lucide-react";
import type {Raffle,RafflePrize} from "@/lib/types";
type PrizeDraft={title:string;description:string};
export function PrizeEditor({raffle,initial,isDemo}:{raffle:Raffle;initial:Array<Pick<RafflePrize,"ordinal"|"title"|"description">>;isDemo:boolean}){
 const router=useRouter();
 const [prizes,setPrizes]=useState<PrizeDraft[]>(initial.length?initial.map(p=>({title:p.title,description:p.description})):
   [{title:raffle.prize||"",description:""}]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 const locked=raffle.status!=="draft"||!!raffle.prizes_locked||isDemo;
 function change(index:number,key:keyof PrizeDraft,value:string){
  setPrizes(p=>p.map((prize,i)=>i===index?{...prize,[key]:value}:prize));setMessage("");
 }
 function reorder(index:number,delta:number){
  setPrizes(current=>{const target=index+delta;if(target<0||target>=current.length)return current;
   const next=[...current];[next[index],next[target]]=[next[target],next[index]];return next;});setMessage("");
 }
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
   <div><span className="eyebrow gold-text">03 / PREMIOS</span><h2>Premios de la rifa</h2>
    <p>Cargá tantos premios como necesites (hasta 50) y ordenalos de primero a último antes de publicar. Cada número vendido solo puede ganar una vez.</p>
   </div><div className="prize-editor-total"><Trophy size={20}/><strong>{prizes.length}</strong><span>{prizes.length===1?"premio":"premios"}</span></div>
  </div>
  <div className="prize-editor-list">
   {prizes.map((prize,i)=><article className="prize-editor-item" key={i}>
    <div className="prize-editor-rank"><strong>{i+1}º</strong><span>PREMIO</span></div>
    <div className="prize-editor-fields">
     <label>Nombre del premio<input value={prize.title} onChange={e=>change(i,"title",e.target.value)} disabled={locked||busy} maxLength={160} placeholder="Ej.: Camiseta oficial del Club"/></label>
     <label>Descripción <small>(opcional)</small><textarea value={prize.description} onChange={e=>change(i,"description",e.target.value)} disabled={locked||busy} maxLength={1200} rows={2} placeholder="Modelo, características, condiciones de entrega..."/></label>
    </div>
    {!locked&&<div className="prize-editor-actions">
      <button type="button" onClick={()=>reorder(i,-1)} disabled={busy||i===0} aria-label="Subir premio"><ArrowUp size={16}/></button>
      <button type="button" onClick={()=>reorder(i,1)} disabled={busy||i===prizes.length-1} aria-label="Bajar premio"><ArrowDown size={16}/></button>
      <button type="button" onClick={()=>setPrizes(p=>p.filter((_,n)=>i!==n))} disabled={busy||prizes.length<=1} aria-label="Quitar premio"><Trash2 size={16}/></button>
    </div>}
   </article>)}
  </div>
  {!locked?<div className="prize-editor-footer">
    <button type="button" className="outline-button" disabled={busy||prizes.length>=50||prizes.length>=raffle.ticket_count}
     onClick={()=>{setPrizes(p=>[...p,{title:"",description:""}]);setMessage("");}}><Plus size={17}/> Agregar premio</button>
    <button type="button" className="primary-button" disabled={busy||!prizes.length||prizes.some(p=>p.title.trim().length<2)}
     onClick={()=>void save()}>{busy?"Guardando...":"Guardar premios"} <Save size={16}/></button>
  </div>:<div className="draw-note"><LockKeyhole size={17}/> {isDemo?"La demo no permite guardar.":"La lista de premios ya está cerrada; el orden y sus características no pueden cambiarse."}</div>}
  {message&&<p role="status" className="prize-editor-success">{message}</p>}
  {error&&<p role="alert" className="form-error">{error}</p>}
  <p className="prize-editor-help">Los ganadores se seleccionarán todos juntos al iniciar la sesión, pero se revelarán y confirmarán premio por premio. El orden que guardás acá será el orden del sorteo.</p>
 </section>;
}
