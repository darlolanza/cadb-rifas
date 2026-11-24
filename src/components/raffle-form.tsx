"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ImagePlus, Info, Save } from "lucide-react";
import type { Raffle } from "@/lib/types";
export function RaffleForm({isDemo,raffle}:{isDemo:boolean;raffle?:Raffle}) {
  const router=useRouter();const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [image,setImage]=useState(raffle?.image_url || "");
  const [title,setTitle]=useState(raffle?.title || "");const [slug,setSlug]=useState(raffle?.slug || "");const [summary,setSummary]=useState(raffle?.summary || "");const [description,setDescription]=useState(raffle?.description || "");const [prize,setPrize]=useState(raffle?.prize || "");const [price,setPrice]=useState(raffle?String(raffle.price_cents/100):"");const [count,setCount]=useState(raffle?String(raffle.ticket_count):"300");const [draw,setDraw]=useState(raffle?.draw_at ? (()=>{const d=new Date(raffle.draw_at);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);})() : "");const [permit,setPermit]=useState(raffle?.permit_ref || "");const [digitalApproval,setDigitalApproval]=useState(raffle?.digital_draw_approval_ref || "");const [terms,setTerms]=useState(raffle?.terms || "");
  useEffect(()=>{if(raffle)setPrize(raffle.prize);},[raffle?.prize]);
  const makeSlug=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80);
  async function upload(file:File) {if(isDemo)return setError("La carga está desactivada en la demo");
    setBusy(true);setError("");const data=new FormData();data.set("file",file);
    try {const response=await fetch("/api/admin/portadas",{method:"POST",body:data});const json=await response.json();if(!response.ok)throw new Error(json.error);setImage(json.url);}catch(e){setError(e instanceof Error?e.message:"Error");}finally{setBusy(false);}
  }
  async function submit(event:React.FormEvent){event.preventDefault();if(isDemo)return;setBusy(true);setError("");
    const body={title,slug,summary,description,prize,price_pesos:Number(price),ticket_count:Number(count),draw_at:draw?new Date(draw).toISOString():null,image_url:image,permit_ref:permit,digital_draw_approval_ref:digitalApproval,terms};
    try {const response=await fetch(raffle?`/api/admin/rifas/${raffle.id}`:"/api/admin/rifas",{method:raffle?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const json=await response.json();if(!response.ok)throw new Error(json.error);router.push("/admin/rifas");router.refresh();}
    catch(e){setError(e instanceof Error?e.message:"Error");}finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="raffle-form-grid"><section className="panel form-panel"><div className="panel-title"><div><span className="eyebrow muted">01 / INFORMACIÓN</span><h2>Datos de la rifa</h2></div></div>
    <div className="form-grid-two"><label className="span-full">Nombre de la rifa<input required minLength={5} maxLength={130} value={title} onChange={e=>{setTitle(e.target.value);if(!raffle)setSlug(makeSlug(e.target.value));}} placeholder="Ej.: Gran rifa del minibásquet"/></label>
      <label className="span-full">Enlace público <small>(slug)</small><div className="input-prefix"><span>/r/</span><input required value={slug} readOnly={!!raffle} pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={e=>setSlug(makeSlug(e.target.value))}/></div></label>
      <label className="span-full">Descripción corta<textarea required rows={2} minLength={10} maxLength={250} value={summary} onChange={e=>setSummary(e.target.value)} placeholder="Una línea que explique la causa"/></label>
      <label className="span-full">Historia y motivo de la recaudación<textarea required rows={6} minLength={15} maxLength={6000} value={description} onChange={e=>setDescription(e.target.value)}/></label>
      <label>Premio principal<input required minLength={3} value={prize} readOnly={!!raffle} onChange={e=>setPrize(e.target.value)} placeholder="Ej.: Camiseta oficial"/>{raffle&&<small>Para modificar los premios y su orden, usá «Premios de la rifa» al final de esta página.</small>}</label>
      <label>Fecha del sorteo<input type="datetime-local" value={draw} onChange={e=>setDraw(e.target.value)}/></label>
      <label>Precio por número (ARS)<input type="number" min="1" required value={price} onChange={e=>setPrice(e.target.value)}/></label>
      <label>Cantidad de números<input type="number" min="10" max="5000" required disabled={!!raffle} value={count} onChange={e=>setCount(e.target.value)}/><small>Primera rifa sugerida: 300 números (001 al 300). El número total queda fijo al crearla.</small></label>
      <label className="span-full">Número de autorización / expediente del sorteo<input value={permit} maxLength={160} onChange={e=>setPermit(e.target.value)} placeholder="Referencia de autorización IPRA"/><small>Podés guardar un borrador sin este dato. Para iniciar la comercialización de una rifa, debe contar con la autorización correspondiente del IPRA.</small></label>
      <label className="span-full">Autorización para sorteo digital <small>(opcional para publicar)</small><input value={digitalApproval} maxLength={160} onChange={e=>setDigitalApproval(e.target.value)} placeholder="Referencia de aprobación para el sorteo digital, si ya la tenés"/><small>Podés publicar la rifa sin completar este campo. Para ejecutar el sorteo digital, sí se requiere autorización expresa del IPRA y su referencia.</small></label>
      <label className="span-full">Bases y condiciones<textarea rows={5} maxLength={6000} value={terms} onChange={e=>setTerms(e.target.value)} placeholder="Fecha, metodología del sorteo, premio, entrega, contactos y condiciones"/></label>
    </div></section>
    <aside><div className="panel form-panel"><div className="panel-title"><div><span className="eyebrow muted">02 / IMAGEN</span><h2>Foto del premio</h2></div></div>
      <div className="image-upload-box">{image?<img src={image} alt="Portada"/>:<ImagePlus size={36}/>}<label className="outline-button" style={{cursor:"pointer"}}>Subir imagen<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>e.target.files?.[0]&&upload(e.target.files[0])}/></label><small>JPG, PNG o WebP · máximo 6 MB</small></div>
      <label>O pegar URL pública<input type="url" value={image} onChange={e=>setImage(e.target.value)}/></label>
    </div><div className="panel form-panel note-card"><Info size={20}/><strong>Antes de publicar</strong><p>Revisá el permiso del IPRA, los datos bancarios y las bases. Para esta modalidad el IPRA debe aprobar expresamente un sorteo digital aleatorio. La pantalla de sorteo podrá ejecutarse una sola vez, exclusivamente entre números vendidos con pago confirmado y después del cierre.</p></div>
    {error&&<div className="alert error">{error}</div>}
    <button className="primary-button wide form-save" disabled={busy||isDemo}>{busy?"Guardando...":raffle?"Guardar cambios":"Crear borrador"}<Save size={17}/></button>
    {isDemo&&<p className="hint">Modo demo: podés completar el formulario pero no guardar.</p>}
    </aside></form>;
}
