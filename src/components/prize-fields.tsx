"use client";
import {ArrowDown,ArrowUp,ImagePlus,Plus,Trash2,Trophy,X} from "lucide-react";
import {optimizeCover} from "@/lib/optimize-image";
export type PrizeDraft={title:string;description:string;image_url?:string|null};
export function PrizeFields({prizes,onChange,max,disabled,busy,onBusy,onError}:{prizes:PrizeDraft[];onChange:(value:PrizeDraft[])=>void;max:number;disabled:boolean;busy:boolean;onBusy:(value:boolean)=>void;onError:(value:string)=>void}){
 const locked=disabled||busy;
 function change(index:number,patch:Partial<PrizeDraft>){onChange(prizes.map((p,i)=>i===index?{...p,...patch}:p));}
 function reorder(index:number,delta:number){const target=index+delta;if(target<0||target>=prizes.length)return;const next=[...prizes];[next[index],next[target]]=[next[target],next[index]];onChange(next);}
 async function upload(index:number,file:File){
  if(locked)return;onBusy(true);onError("");
  try{const data=new FormData();data.set("file",await optimizeCover(file,true));data.set("purpose","prize");
   const response=await fetch("/api/admin/portadas",{method:"POST",body:data});const result=await response.json();
   if(!response.ok||typeof result.url!=="string")throw new Error(result.error||"No se pudo subir la foto");
   change(index,{image_url:result.url});
  }catch(e){onError(e instanceof Error?e.message:"No se pudo subir la foto");}finally{onBusy(false);}
 }
 return <div className="prize-fields">
  <div className="prize-fields-count"><Trophy size={16} aria-hidden="true"/> {prizes.length} {prizes.length===1?"premio":"premios"} · Las fotos son opcionales.</div>
  <div className="prize-editor-list">
  {prizes.map((prize,i)=><article className="prize-editor-item prize-photo-item" key={i}>
   <div className="prize-editor-rank"><strong>{i+1}º</strong><span>PREMIO</span></div>
   <div className="prize-editor-fields">
    <label>Nombre del premio<input required value={prize.title} onChange={e=>change(i,{title:e.target.value})} disabled={locked} minLength={i===0?3:2} maxLength={160} placeholder="Ej.: Camiseta oficial"/></label>
    <label>Descripción (opcional)<textarea value={prize.description} onChange={e=>change(i,{description:e.target.value})} disabled={locked} maxLength={1200} rows={2} placeholder="Características, modelo, entrega..."/></label>
    <div className="prize-photo-field">
      <div className="prize-photo-preview">{prize.image_url?<img src={prize.image_url} alt="Foto del premio"/>:<ImagePlus size={23} aria-hidden="true"/>}</div>
      {!disabled&&<div className="prize-photo-controls">
        <label className="outline-button prize-photo-upload">{prize.image_url?"Cambiar foto":"Agregar foto"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={locked} aria-label={`Foto del premio ${i+1} (opcional)`} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void upload(i,file);}}/></label>
        {prize.image_url&&<button type="button" className="outline-button" disabled={locked} onClick={()=>change(i,{image_url:null})}><X size={14}/> Quitar</button>}
        <small>Opcional · WebP hasta 100 KB</small>
      </div>}
    </div>
   </div>
   {!disabled&&<div className="prize-editor-actions">
    <button type="button" onClick={()=>reorder(i,-1)} disabled={locked||i===0} aria-label="Subir premio"><ArrowUp size={16}/></button>
    <button type="button" onClick={()=>reorder(i,1)} disabled={locked||i===prizes.length-1} aria-label="Bajar premio"><ArrowDown size={16}/></button>
    <button type="button" onClick={()=>onChange(prizes.filter((_,n)=>i!==n))} disabled={locked||prizes.length<=1} aria-label="Quitar premio"><Trash2 size={16}/></button>
   </div>}
  </article>)}
  </div>
  {!disabled&&<button type="button" className="outline-button prize-add" disabled={locked||prizes.length>=Math.min(50,max)} onClick={()=>onChange([...prizes,{title:"",description:"",image_url:null}])}><Plus size={17}/> Agregar premio</button>}
 </div>;
}
